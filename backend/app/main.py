
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from app.routes.aws import router as aws_router
from app.database import engine, Base
from app.models.user import User
from app.models.aws_connection import AWSConnection
from app.models.infrastructure import InfrastructureRequest
from app.routes.auth import router as auth_router
from app.routes.infrastructure import router as infrastructure_router
from app.routes.ai import router as ai_router

# 1. Create FastAPI application FIRST
app = FastAPI(
    title="CloudForge API",
    description="AWS Infrastructure Provisioning Platform",
    version="1.0.0"
)

# 2. Configure CORS AFTER creating app
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# 3. Create database tables
Base.metadata.create_all(bind=engine)


# 4. Register API routes
app.include_router(auth_router)
app.include_router(aws_router)
app.include_router(infrastructure_router)
app.include_router(ai_router)
# 5. Home endpoint
@app.get("/")
def home():
    return {
        "message": "Welcome to CloudForge",
        "status": "running"
    }


# 6. Database check
@app.get("/db-check")
def db_check():
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))

    return {
        "database": "MySQL connected"
    }
