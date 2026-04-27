from fastapi import APIRouter, HTTPException, status, Depends, Query
from database import get_supabase_admin
from models.message import SendMessageRequest, UpdateMessageRequest, PaginatedMessages
from middleware.auth import require_verified_email
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/messages", tags=["Messages"])


def _check_channel_membership(client, channel_id: str, user_id: str):
    """Raise 403 if the user is not a member of the channel."""
    membership = (
        client.table("channel_members")
        .select("id")
        .eq("channel_id", channel_id)
        .eq("user_id", user_id)
        .execute()
    )
    if not membership.data:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this channel.",
        )


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    summary="Send a message to a channel",
)
async def send_message(
    payload: SendMessageRequest,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    _check_channel_membership(client, payload.channel_id, current_user["id"])

    try:
        msg_data = {
            "content": payload.content,
            "channel_id": payload.channel_id,
            "user_id": current_user["id"],
            "is_edited": False,
        }
        if payload.parent_message_id:
            msg_data["parent_message_id"] = payload.parent_message_id

        response = client.table("messages").insert(msg_data).execute()
        if not response.data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Could not send message.",
            )

        # Update channel's updated_at timestamp
        client.table("channels").update({"updated_at": "now()"}).eq(
            "id", payload.channel_id
        ).execute()

        return response.data[0]
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Send message error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to send message.",
        )


@router.get(
    "/channel/{channel_id}",
    response_model=PaginatedMessages,
    summary="Get paginated messages for a channel",
)
async def get_channel_messages(
    channel_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    _check_channel_membership(client, channel_id, current_user["id"])

    try:
        offset = (page - 1) * page_size

        # Count total
        count_resp = (
            client.table("messages")
            .select("id", count="exact")
            .eq("channel_id", channel_id)
            .is_("parent_message_id", "null")  # top-level only
            .execute()
        )
        total = count_resp.count or 0

        # Fetch messages with sender profile joined
        response = (
            client.table("messages")
            .select("*, profiles(id, username, full_name, avatar_url)")
            .eq("channel_id", channel_id)
            .is_("parent_message_id", "null")
            .order("created_at", desc=False)
            .range(offset, offset + page_size - 1)
            .execute()
        )

        messages = response.data or []
        return PaginatedMessages(
            data=messages,
            total=total,
            page=page,
            page_size=page_size,
            has_more=(offset + page_size) < total,
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get messages error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not retrieve messages.",
        )


@router.get(
    "/{message_id}/replies",
    summary="Get thread replies for a message",
)
async def get_replies(
    message_id: str,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()

    # Verify the message exists and user is in its channel
    msg = (
        client.table("messages")
        .select("channel_id")
        .eq("id", message_id)
        .single()
        .execute()
    )
    if not msg.data:
        raise HTTPException(status_code=404, detail="Message not found.")
    _check_channel_membership(client, msg.data["channel_id"], current_user["id"])

    try:
        response = (
            client.table("messages")
            .select("*, profiles(id, username, full_name, avatar_url)")
            .eq("parent_message_id", message_id)
            .order("created_at", desc=False)
            .execute()
        )
        return response.data or []
    except Exception as e:
        logger.error(f"Get replies error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not retrieve replies.",
        )


@router.patch(
    "/{message_id}",
    summary="Edit a message (owner only)",
)
async def edit_message(
    message_id: str,
    payload: UpdateMessageRequest,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()

    # Confirm ownership
    msg = (
        client.table("messages")
        .select("user_id, channel_id")
        .eq("id", message_id)
        .single()
        .execute()
    )
    if not msg.data:
        raise HTTPException(status_code=404, detail="Message not found.")
    if msg.data["user_id"] != current_user["id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only edit your own messages.",
        )

    try:
        response = (
            client.table("messages")
            .update({"content": payload.content, "is_edited": True})
            .eq("id", message_id)
            .execute()
        )
        return response.data[0]
    except Exception as e:
        logger.error(f"Edit message error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not edit message.",
        )


@router.delete(
    "/{message_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a message (owner only)",
)
async def delete_message(
    message_id: str,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()

    msg = (
        client.table("messages")
        .select("user_id")
        .eq("id", message_id)
        .single()
        .execute()
    )
    if not msg.data:
        raise HTTPException(status_code=404, detail="Message not found.")
    if msg.data["user_id"] != current_user["id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own messages.",
        )

    try:
        client.table("messages").delete().eq("id", message_id).execute()
    except Exception as e:
        logger.error(f"Delete message error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not delete message.",
        )
