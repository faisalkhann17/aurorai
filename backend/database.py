from supabase import create_client, Client
from config import get_settings

settings = get_settings()


def get_supabase() -> Client:
    """Anon-key client — respects Row Level Security (RLS)."""
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)


def get_supabase_admin() -> Client:
    """
    Service-role client — bypasses RLS.
    Use ONLY for admin operations (e.g., verifying tokens server-side,
    reading data that should not be exposed to anon clients).
    """
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
