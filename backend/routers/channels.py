from fastapi import APIRouter, HTTPException, status, Depends, Query
from database import get_supabase_admin
from models.channel import (
    Channel,
    CreateChannelRequest,
    UpdateChannelRequest,
    AddMemberRequest,
    DirectMessageRequest,
    ChannelType,
)
from middleware.auth import require_verified_email
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/channels", tags=["Channels"])


@router.post(
    "",
    response_model=Channel,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new channel",
)
async def create_channel(
    payload: CreateChannelRequest,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    try:
        # Create the channel
        channel_data = {
            "name": payload.name,
            "description": payload.description,
            "type": payload.type.value,
            "created_by": current_user["id"],
        }
        ch_response = client.table("channels").insert(channel_data).execute()
        if not ch_response.data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Could not create channel.",
            )
        channel = ch_response.data[0]

        # Auto-add creator as a member with 'owner' role
        client.table("channel_members").insert(
            {
                "channel_id": channel["id"],
                "user_id": current_user["id"],
                "role": "owner",
            }
        ).execute()

        return Channel(**channel)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Create channel error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Channel creation failed.",
        )


@router.get(
    "",
    response_model=list[Channel],
    summary="List all public channels",
)
async def list_channels(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    try:
        response = (
            client.table("channels")
            .select("*")
            .eq("type", "public")
            .order("created_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return [Channel(**c) for c in (response.data or [])]
    except Exception as e:
        logger.error(f"List channels error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not list channels.",
        )


@router.get(
    "/my",
    response_model=list[Channel],
    summary="Get channels the current user is a member of",
)
async def my_channels(current_user: dict = Depends(require_verified_email)):
    client = get_supabase_admin()
    try:
        # Get channel IDs the user belongs to
        membership = (
            client.table("channel_members")
            .select("channel_id")
            .eq("user_id", current_user["id"])
            .execute()
        )
        channel_ids = [m["channel_id"] for m in (membership.data or [])]
        if not channel_ids:
            return []

        response = (
            client.table("channels")
            .select("*")
            .in_("id", channel_ids)
            .order("updated_at", desc=True)
            .execute()
        )
        return [Channel(**c) for c in (response.data or [])]
    except Exception as e:
        logger.error(f"My channels error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not retrieve your channels.",
        )


@router.get(
    "/{channel_id}",
    response_model=Channel,
    summary="Get a specific channel by ID",
)
async def get_channel(
    channel_id: str,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    try:
        response = (
            client.table("channels")
            .select("*")
            .eq("id", channel_id)
            .single()
            .execute()
        )
        if not response.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Channel not found.",
            )
        channel = response.data

        # Private channels: only members can view
        if channel["type"] == "private":
            membership = (
                client.table("channel_members")
                .select("id")
                .eq("channel_id", channel_id)
                .eq("user_id", current_user["id"])
                .execute()
            )
            if not membership.data:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You are not a member of this channel.",
                )

        return Channel(**channel)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get channel error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not retrieve channel.",
        )


@router.patch(
    "/{channel_id}",
    response_model=Channel,
    summary="Update a channel (owner only)",
)
async def update_channel(
    channel_id: str,
    payload: UpdateChannelRequest,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()

    # Only owner can update
    membership = (
        client.table("channel_members")
        .select("role")
        .eq("channel_id", channel_id)
        .eq("user_id", current_user["id"])
        .single()
        .execute()
    )
    if not membership.data or membership.data["role"] != "owner":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the channel owner can update it.",
        )

    update_data = payload.model_dump(exclude_none=True)
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields to update.",
        )

    try:
        response = (
            client.table("channels")
            .update(update_data)
            .eq("id", channel_id)
            .execute()
        )
        return Channel(**response.data[0])
    except Exception as e:
        logger.error(f"Update channel error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Channel update failed.",
        )


@router.delete(
    "/{channel_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a channel (owner only)",
)
async def delete_channel(
    channel_id: str,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()

    membership = (
        client.table("channel_members")
        .select("role")
        .eq("channel_id", channel_id)
        .eq("user_id", current_user["id"])
        .single()
        .execute()
    )
    if not membership.data or membership.data["role"] != "owner":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the channel owner can delete it.",
        )

    try:
        client.table("channels").delete().eq("id", channel_id).execute()
    except Exception as e:
        logger.error(f"Delete channel error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Channel deletion failed.",
        )


@router.post(
    "/{channel_id}/join",
    summary="Join a public channel",
)
async def join_channel(
    channel_id: str,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    channel = (
        client.table("channels").select("type").eq("id", channel_id).single().execute()
    )
    if not channel.data:
        raise HTTPException(status_code=404, detail="Channel not found.")
    if channel.data["type"] != "public":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only public channels can be joined freely.",
        )

    try:
        client.table("channel_members").upsert(
            {
                "channel_id": channel_id,
                "user_id": current_user["id"],
                "role": "member",
            }
        ).execute()
        return {"message": "Joined channel successfully."}
    except Exception as e:
        logger.error(f"Join channel error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not join channel.",
        )


@router.post(
    "/{channel_id}/leave",
    summary="Leave a channel",
)
async def leave_channel(
    channel_id: str,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    try:
        client.table("channel_members").delete().eq("channel_id", channel_id).eq(
            "user_id", current_user["id"]
        ).execute()
        return {"message": "Left channel successfully."}
    except Exception as e:
        logger.error(f"Leave channel error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not leave channel.",
        )


@router.post(
    "/{channel_id}/members",
    summary="Add a member to a private channel (owner/admin only)",
)
async def add_member(
    channel_id: str,
    payload: AddMemberRequest,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    membership = (
        client.table("channel_members")
        .select("role")
        .eq("channel_id", channel_id)
        .eq("user_id", current_user["id"])
        .single()
        .execute()
    )
    if not membership.data or membership.data["role"] not in ("owner", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only owners and admins can add members.",
        )

    try:
        client.table("channel_members").upsert(
            {
                "channel_id": channel_id,
                "user_id": payload.user_id,
                "role": "member",
            }
        ).execute()
        return {"message": "Member added."}
    except Exception as e:
        logger.error(f"Add member error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not add member.",
        )


@router.get(
    "/{channel_id}/members",
    summary="List members of a channel",
)
async def list_members(
    channel_id: str,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    try:
        response = (
            client.table("channel_members")
            .select("user_id, role, profiles(id, username, full_name, avatar_url, is_online)")
            .eq("channel_id", channel_id)
            .execute()
        )
        return response.data or []
    except Exception as e:
        logger.error(f"List members error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not retrieve members.",
        )


@router.post(
    "/dm",
    response_model=Channel,
    status_code=status.HTTP_201_CREATED,
    summary="Create or get a Direct Message channel with another user",
)
async def create_or_get_dm(
    payload: DirectMessageRequest,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    user_a = current_user["id"]
    user_b = payload.recipient_id

    if user_a == user_b:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot create a DM with yourself.",
        )

    try:
        # Check if DM already exists between these two users
        # DM channels have type='direct' and exactly 2 members
        members_a = (
            client.table("channel_members")
            .select("channel_id")
            .eq("user_id", user_a)
            .execute()
        )
        channel_ids_a = {m["channel_id"] for m in (members_a.data or [])}

        members_b = (
            client.table("channel_members")
            .select("channel_id")
            .eq("user_id", user_b)
            .execute()
        )
        channel_ids_b = {m["channel_id"] for m in (members_b.data or [])}

        shared_ids = list(channel_ids_a & channel_ids_b)
        if shared_ids:
            # Check if any shared channel is a DM
            existing = (
                client.table("channels")
                .select("*")
                .in_("id", shared_ids)
                .eq("type", "direct")
                .limit(1)
                .execute()
            )
            if existing.data:
                return Channel(**existing.data[0])

        # Create new DM channel
        ch = (
            client.table("channels")
            .insert(
                {
                    "name": f"dm-{user_a[:8]}-{user_b[:8]}",
                    "type": "direct",
                    "created_by": user_a,
                }
            )
            .execute()
        )
        channel = ch.data[0]

        # Add both users
        client.table("channel_members").insert(
            [
                {"channel_id": channel["id"], "user_id": user_a, "role": "member"},
                {"channel_id": channel["id"], "user_id": user_b, "role": "member"},
            ]
        ).execute()

        return Channel(**channel)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Create DM error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not create DM channel.",
        )
