from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.admin import router as admin_router
from app.api.routes.companion import router as companion_router
from app.api.routes.onboarding import router as onboarding_router
from app.api.routes.progress import router as progress_router
from app.core.config import settings

app = FastAPI(
    title="FormAtlas Platform API",
    version="1.0.0",
    description="Deterministic workout engine, OR-Tools nutrition optimiser, progress tracking, RBAC admin console, and Groq AI Fitness Companion.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(companion_router)
app.include_router(onboarding_router)
app.include_router(progress_router)
app.include_router(admin_router)
