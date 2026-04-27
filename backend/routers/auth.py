from fastapi import APIRouter, HTTPException, status, Depends
from database import get_supabase, get_supabase_admin
from models.auth import (
    SignUpRequest,
    SignInRequest,
    ResendVerificationRequest,
    VerifyEmailRequest,
    RefreshTokenRequest,
    PasswordResetRequest,
    PasswordUpdateRequest,
    AuthResponse,
    MessageResponse,
)
from middleware.auth import get_current_user
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/signup",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new account",
    description=(
        "Creates a new user account and sends a verification email. "
        "The user must click the link in the email before they can sign in."
    ),
)
async def signup(payload: SignUpRequest):
    """
    Sign up flow:
    1. Create user in Supabase Auth (triggers verification email automatically).
    2. On email confirmation, a database trigger creates the profile row.
    3. User can sign in only after verifying their email.
    """
    client = get_supabase()
    try:
        response = client.auth.sign_up(
            {
                "email": payload.email,
                "password": payload.password,
                "options": {
                    "data": {
                        "username": payload.username,
                        "full_name": payload.full_name or payload.username,
                    }
                },
            }
        )

        if response.user is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Signup failed. The email may already be registered.",
            )

        return MessageResponse(
            message=(
                f"Account created! A verification email has been sent to {payload.email}. "
                "Please check your inbox (and spam folder) and click the confirmation link."
            )
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Signup error: {e}")
        error_msg = str(e).lower()
        if "already registered" in error_msg or "already exists" in error_msg:
            raise HTTPException(status_code=409, detail="An account with this email already exists.")
        if "weak" in error_msg or "password" in error_msg:
            raise HTTPException(
                status_code=400,
                detail="Password is too weak. Use at least 8 characters with uppercase, lowercase, a number, and a special character."
            )
        raise HTTPException(status_code=400, detail=f"Signup failed: {str(e)}")


@router.post(
    "/signin",
    response_model=AuthResponse,
    summary="Sign in with email and password",
    description="Returns access and refresh tokens. Requires email to be verified.",
)
async def signin(payload: SignInRequest):
    client = get_supabase()
    try:
        response = client.auth.sign_in_with_password(
            {"email": payload.email, "password": payload.password}
        )

        if response.user is None or response.session is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )

        user = response.user
        session = response.session

        # Block sign-in if email is not confirmed
        if not user.email_confirmed_at:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Your email address is not verified. "
                    "Please check your inbox and confirm your email first."
                ),
            )

        return AuthResponse(
            access_token=session.access_token,
            refresh_token=session.refresh_token,
            token_type="bearer",
            expires_in=session.expires_in,
            user={
                "id": user.id,
                "email": user.email,
                "username": user.user_metadata.get("username"),
                "full_name": user.user_metadata.get("full_name"),
                "email_confirmed_at": str(user.email_confirmed_at),
            },
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Signin error: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )


@router.post(
    "/signout",
    response_model=MessageResponse,
    summary="Sign out the current user",
)
async def signout(current_user: dict = Depends(get_current_user)):
    client = get_supabase()
    try:
        client.auth.sign_out()
        return MessageResponse(message="Successfully signed out.")
    except Exception as e:
        logger.error(f"Signout error: {e}")
        return MessageResponse(message="Signed out.")


@router.post(
    "/refresh",
    response_model=AuthResponse,
    summary="Refresh access token using a refresh token",
)
async def refresh_token(payload: RefreshTokenRequest):
    client = get_supabase()
    try:
        response = client.auth.refresh_session(payload.refresh_token)
        if response.session is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired refresh token.",
            )
        session = response.session
        user = response.user
        return AuthResponse(
            access_token=session.access_token,
            refresh_token=session.refresh_token,
            token_type="bearer",
            expires_in=session.expires_in,
            user={
                "id": user.id,
                "email": user.email,
                "username": user.user_metadata.get("username"),
                "full_name": user.user_metadata.get("full_name"),
            },
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Refresh error: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not refresh session.",
        )


@router.post(
    "/resend-verification",
    response_model=MessageResponse,
    summary="Resend the email verification link",
)
async def resend_verification(payload: ResendVerificationRequest):
    client = get_supabase()
    try:
        client.auth.resend({"type": "signup", "email": payload.email})
        return MessageResponse(
            message=(
                f"Verification email resent to {payload.email}. "
                "Please check your inbox and spam folder."
            )
        )
    except Exception as e:
        logger.error(f"Resend verification error: {e}")
        # Always return success to prevent email enumeration attacks
        return MessageResponse(
            message=(
                f"If {payload.email} is registered and unverified, "
                "a new verification email has been sent."
            )
        )


@router.post(
    "/verify-email",
    response_model=AuthResponse,
    summary="Verify email using OTP token hash (from the confirmation link)",
)
async def verify_email(payload: VerifyEmailRequest):
    """
    Called after the user clicks the confirmation link.
    Supabase sends: /auth/callback?token_hash=<hash>&type=email
    Forward those query params here to complete verification.
    """
    client = get_supabase()
    try:
        response = client.auth.verify_otp(
            {"token_hash": payload.token_hash, "type": payload.type}
        )
        if response.session is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired verification token.",
            )
        session = response.session
        user = response.user
        return AuthResponse(
            access_token=session.access_token,
            refresh_token=session.refresh_token,
            token_type="bearer",
            expires_in=session.expires_in,
            user={
                "id": user.id,
                "email": user.email,
                "username": user.user_metadata.get("username"),
                "full_name": user.user_metadata.get("full_name"),
                "email_confirmed_at": str(user.email_confirmed_at),
            },
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Email verification error: {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email verification failed. The link may have expired.",
        )


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    summary="Send a password reset email",
)
async def forgot_password(payload: PasswordResetRequest):
    client = get_supabase()
    try:
        client.auth.reset_password_email(payload.email)
        return MessageResponse(
            message=(
                f"If {payload.email} is registered, a password reset link has been sent. "
                "Please check your inbox."
            )
        )
    except Exception as e:
        logger.error(f"Password reset error: {e}")
        return MessageResponse(
            message=(
                f"If {payload.email} is registered, a password reset link has been sent."
            )
        )


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    summary="Update password (requires a valid reset session)",
)
async def reset_password(
    payload: PasswordUpdateRequest,
    current_user: dict = Depends(get_current_user),
):
    admin_client = get_supabase_admin()
    try:
        admin_client.auth.admin.update_user_by_id(
            current_user["id"], {"password": payload.password}
        )
        return MessageResponse(message="Password updated successfully.")
    except Exception as e:
        logger.error(f"Password update error: {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to update password.",
        )


@router.get(
    "/me",
    summary="Get the currently authenticated user",
)
async def get_me(current_user: dict = Depends(get_current_user)):
    return current_user
