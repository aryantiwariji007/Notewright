from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from src.database import get_async_session
from src.settings.models import UserSetting

router = APIRouter(tags=["settings"])

class SettingSchema(BaseModel):
    key: str
    value: str

class PersonaUpdateSchema(BaseModel):
    persona: str

@router.get("/settings")
async def get_all_settings(session: AsyncSession = Depends(get_async_session)):
    result = await session.execute(select(UserSetting))
    settings_list = result.scalars().all()
    return {s.key: s.value for s in settings_list}

@router.get("/settings/persona")
async def get_persona(session: AsyncSession = Depends(get_async_session)):
    result = await session.execute(select(UserSetting).where(UserSetting.key == "analysis_persona"))
    setting = result.scalar_one_or_none()
    if not setting:
        return {"persona": "general"}
    return {"persona": setting.value}

@router.put("/settings/persona")
async def update_persona(data: PersonaUpdateSchema, session: AsyncSession = Depends(get_async_session)):
    result = await session.execute(select(UserSetting).where(UserSetting.key == "analysis_persona"))
    setting = result.scalar_one_or_none()
    
    if not setting:
        setting = UserSetting(key="analysis_persona", value=data.persona)
        session.add(setting)
    else:
        setting.value = data.persona
    
    await session.commit()
    return {"status": "success", "persona": data.persona}

class ModesUpdateSchema(BaseModel):
    modes: list[str]

@router.get("/settings/modes")
async def get_modes(session: AsyncSession = Depends(get_async_session)):
    import json
    result = await session.execute(select(UserSetting).where(UserSetting.key == "analysis_modes"))
    setting = result.scalar_one_or_none()
    if not setting:
        return {"modes": ["summary", "action_items", "knowledge"]}
    try:
        return {"modes": json.loads(setting.value)}
    except:
        return {"modes": ["summary", "action_items", "knowledge"]}

@router.put("/settings/modes")
async def update_modes(data: ModesUpdateSchema, session: AsyncSession = Depends(get_async_session)):
    import json
    result = await session.execute(select(UserSetting).where(UserSetting.key == "analysis_modes"))
    setting = result.scalar_one_or_none()
    
    value_str = json.dumps(data.modes)
    if not setting:
        setting = UserSetting(key="analysis_modes", value=value_str)
        session.add(setting)
    else:
        setting.value = value_str
    
    await session.commit()
    return {"status": "success", "modes": data.modes}

class NotificationPreferencesSchema(BaseModel):
    email_digest: bool = False
    action_item_reminders: bool = False
    processing_updates: bool = True

@router.get("/settings/notifications")
async def get_notifications(session: AsyncSession = Depends(get_async_session)):
    import json
    result = await session.execute(select(UserSetting).where(UserSetting.key == "notification_preferences"))
    setting = result.scalar_one_or_none()
    
    default_prefs = {
        "email_digest": False,
        "action_item_reminders": False,
        "processing_updates": True
    }
    
    if not setting:
        return default_prefs
        
    try:
        stored_prefs = json.loads(setting.value)
        # Merge with defaults to handle new keys added in future
        return {**default_prefs, **stored_prefs}
    except:
        return default_prefs

@router.put("/settings/notifications")
async def update_notifications(data: NotificationPreferencesSchema, session: AsyncSession = Depends(get_async_session)):
    import json
    result = await session.execute(select(UserSetting).where(UserSetting.key == "notification_preferences"))
    setting = result.scalar_one_or_none()
    
    value_str = json.dumps(data.model_dump())
    
    if not setting:
        setting = UserSetting(key="notification_preferences", value=value_str)
        session.add(setting)
    else:
        setting.value = value_str
    
    await session.commit()
    return {"status": "success", "preferences": data.model_dump()}
