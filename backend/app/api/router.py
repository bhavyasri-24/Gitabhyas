from fastapi import APIRouter

from app.api.routes import auth_otp, auth_sessions, health, me

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth_otp.router)
api_router.include_router(auth_sessions.router)
api_router.include_router(me.router)