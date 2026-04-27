from fastapi import APIRouter, HTTPException, status, Depends, Query
from database import get_supabase_admin
from models.user import UserProfile, UpdateProfileRequest, UserSearchResult
from middleware.auth import require_verified_email
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/users", tags=["Users"])


@router.get(
    "/profile",
    response_model=UserProfile,
    summary="Get the current user's profile",
)
async def get_my_profile(current_user: dict = Depends(require_verified_email)):
    client = get_supabase_admin()
    try:
        response = (
            client.table("profiles")
            .select("*")
            .eq("id", current_user["id"])
            .single()
            .execute()
        )
        if not response.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Profile not found.",
            )
        return UserProfile(**response.data)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get profile error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not retrieve profile.",
        )


@router.patch(
    "/profile",
    response_model=UserProfile,
    summary="Update the current user's profile",
)
async def update_my_profile(
    payload: UpdateProfileRequest,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    update_data = payload.model_dump(exclude_none=True)
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided to update.",
        )

    # Check username uniqueness if being updated
    if "username" in update_data:
        existing = (
            client.table("profiles")
            .select("id")
            .eq("username", update_data["username"])
            .neq("id", current_user["id"])
            .execute()
        )
        if existing.data:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Username is already taken.",
            )

    try:
        response = (
            client.table("profiles")
            .update(update_data)
            .eq("id", current_user["id"])
            .execute()
        )
        if not response.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Profile not found.",
            )
        return UserProfile(**response.data[0])
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Update profile error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not update profile.",
        )


@router.get(
    "/search",
    response_model=list[UserSearchResult],
    summary="Search users by username or full name",
)
async def search_users(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(20, ge=1, le=50),
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    try:
        response = (
            client.table("profiles")
            .select("id, username, full_name, avatar_url, is_online")
            .or_(f"username.ilike.%{q}%,full_name.ilike.%{q}%")
            .neq("id", current_user["id"])
            .limit(limit)
            .execute()
        )
        return [UserSearchResult(**u) for u in (response.data or [])]
    except Exception as e:
        logger.error(f"Search users error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Search failed.",
        )


@router.get(
    "/{user_id}",
    response_model=UserProfile,
    summary="Get another user's public profile",
)
async def get_user_profile(
    user_id: str,
    current_user: dict = Depends(require_verified_email),
):
    client = get_supabase_admin()
    try:
        response = (
            client.table("profiles")
            .select("*")
            .eq("id", user_id)
            .single()
            .execute()
        )
        if not response.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found.",
            )
        return UserProfile(**response.data)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get user profile error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not retrieve user profile.",
        )


@router.patch(
    "/presence/online",
    summary="Mark the current user as online",
)
async def set_online(current_user: dict = Depends(require_verified_email)):
    client = get_supabase_admin()
    client.table("profiles").update({"is_online": True}).eq(
        "id", current_user["id"]
    ).execute()
    return {"status": "online"}


@router.patch(
    "/presence/offline",
    summary="Mark the current user as offline",
)
async def set_offline(current_user: dict = Depends(require_verified_email)):
    client = get_supabase_admin()
    client.table("profiles").update({"is_online": False}).eq(
        "id", current_user["id"]
    ).execute()
    return {"status": "offline"}
