from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from database import get_supabase_admin
import logging

logger = logging.getLogger(__name__)
bearer_scheme = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> dict:
    """
    Validates the Supabase JWT access token supplied in the
    'Authorization: Bearer <token>' header.

    Returns the authenticated user dict on success, raises 401 on failure.
    """
    token = credentials.credentials
    try:
        admin_client = get_supabase_admin()
        # Supabase verifies the JWT and returns the user
        response = admin_client.auth.get_user(token)
        user = response.user
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired token",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return {
            "id": user.id,
            "email": user.email,
            "email_confirmed_at": user.email_confirmed_at,
            "user_metadata": user.user_metadata,
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Token validation error: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )


async def require_verified_email(
    current_user: dict = Depends(get_current_user),
) -> dict:
    """
    Extends get_current_user — additionally requires that the user
    has confirmed their email address before accessing the route.
    """
    if not current_user.get("email_confirmed_at"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email address not verified. Please check your inbox and confirm your email.",
        )
    return current_user
