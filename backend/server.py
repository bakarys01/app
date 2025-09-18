from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime, timezone
import os
import uuid
from dotenv import load_dotenv
import asyncio

# Load environment variables
load_dotenv()

# Import emergentintegrations for OpenAI
from emergentintegrations.llm.chat import LlmChat, UserMessage

app = FastAPI(title="Language Learning API", version="1.0.0")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB connection
MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY', 'your-openai-api-key-here')

client = AsyncIOMotorClient(MONGO_URL)
db = client.language_learning

# Pydantic models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    native_language: str
    target_languages: List[str] = []
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class TranslationRequest(BaseModel):
    text: str
    from_language: str
    to_language: str

class TranslationResponse(BaseModel):
    original_text: str
    translated_text: str
    from_language: str
    to_language: str
    explanation: Optional[str] = None

class ConversationMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    user_id: str
    message: str
    response: str
    language: str
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class VocabularyItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    word: str
    translation: str
    from_language: str
    to_language: str
    definition: str
    example_sentence: str
    difficulty_level: str = "beginner"
    learned: bool = False
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class GrammarLesson(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    language: str
    topic: str
    explanation: str
    examples: List[str]
    exercises: List[Dict[str, Any]]
    completed: bool = False
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class LearningSession(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    session_type: str  # "translation", "conversation", "vocabulary", "grammar"
    language: str
    duration_minutes: int = 0
    progress_score: float = 0.0
    completed: bool = False
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

# Helper function to get OpenAI chat instance
async def get_openai_chat(session_id: str, system_message: str = "You are a helpful language learning assistant."):
    chat = LlmChat(
        api_key=OPENAI_API_KEY,
        session_id=session_id,
        system_message=system_message
    ).with_model("openai", "gpt-4o")
    return chat

# API Routes

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "message": "Language Learning API is running"}

# User Management
@app.post("/api/users", response_model=User)
async def create_user(user: User):
    user_dict = user.dict()
    await db.users.insert_one(user_dict)
    return user

@app.get("/api/users/{user_id}", response_model=User)
async def get_user(user_id: str):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return User(**user)

# Translation Service
@app.post("/api/translate", response_model=TranslationResponse)
async def translate_text(request: TranslationRequest):
    try:
        chat = await get_openai_chat(
            session_id=f"translation_{uuid.uuid4()}",
            system_message=f"You are a professional translator. Translate text from {request.from_language} to {request.to_language}. Provide the translation and a brief explanation of any cultural or linguistic nuances if relevant."
        )
        
        user_message = UserMessage(
            text=f"Translate this text from {request.from_language} to {request.to_language}: '{request.text}'. Also provide a brief explanation of the translation if there are any interesting linguistic or cultural aspects."
        )
        
        response = await chat.send_message(user_message)
        
        # Parse the response (assuming it contains both translation and explanation)
        lines = response.strip().split('\n')
        translated_text = lines[0] if lines else response
        explanation = '\n'.join(lines[1:]) if len(lines) > 1 else None
        
        return TranslationResponse(
            original_text=request.text,
            translated_text=translated_text,
            from_language=request.from_language,
            to_language=request.to_language,
            explanation=explanation
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Translation failed: {str(e)}")

# Conversation Practice
@app.post("/api/conversation", response_model=ConversationMessage)
async def start_conversation(session_id: str, user_id: str, message: str, language: str):
    try:
        chat = await get_openai_chat(
            session_id=session_id,
            system_message=f"You are a friendly language learning partner. Have a natural conversation in {language}. Provide helpful corrections and suggestions when appropriate, but keep the conversation flowing naturally. Be encouraging and supportive."
        )
        
        user_message = UserMessage(text=message)
        response = await chat.send_message(user_message)
        
        conversation = ConversationMessage(
            session_id=session_id,
            user_id=user_id,
            message=message,
            response=response,
            language=language
        )
        
        # Store in database
        conversation_dict = conversation.dict()
        await db.conversations.insert_one(conversation_dict)
        
        return conversation
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Conversation failed: {str(e)}")

@app.get("/api/conversations/{session_id}", response_model=List[ConversationMessage])
async def get_conversation_history(session_id: str):
    conversations = await db.conversations.find({"session_id": session_id}).sort("timestamp", 1).to_list(length=None)
    return [ConversationMessage(**conv) for conv in conversations]

# Vocabulary Building
@app.post("/api/vocabulary", response_model=VocabularyItem)
async def add_vocabulary_word(vocab_item: VocabularyItem):
    try:
        # Get AI explanation for the word
        chat = await get_openai_chat(
            session_id=f"vocab_{uuid.uuid4()}",
            system_message=f"You are a language learning assistant. Provide clear definitions, translations, and example sentences for vocabulary words."
        )
        
        user_message = UserMessage(
            text=f"Explain the word '{vocab_item.word}' in {vocab_item.from_language}. Provide: 1) Translation to {vocab_item.to_language}, 2) Clear definition, 3) Example sentence using the word, 4) Difficulty level (beginner/intermediate/advanced)."
        )
        
        response = await chat.send_message(user_message)
        
        # Parse response (this is simplified - in practice you'd want more robust parsing)
        lines = [line.strip() for line in response.split('\n') if line.strip()]
        
        vocab_item.definition = response  # For now, store the full response
        vocab_item.example_sentence = "Example will be extracted from AI response"
        
        vocab_dict = vocab_item.dict()
        await db.vocabulary.insert_one(vocab_dict)
        
        return vocab_item
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Vocabulary addition failed: {str(e)}")

@app.get("/api/vocabulary/{user_id}", response_model=List[VocabularyItem])
async def get_user_vocabulary(user_id: str):
    vocab_items = await db.vocabulary.find({"user_id": user_id}).to_list(length=None)
    return [VocabularyItem(**item) for item in vocab_items]

# Grammar Lessons
@app.post("/api/grammar/generate", response_model=GrammarLesson)
async def generate_grammar_lesson(user_id: str, language: str, topic: str):
    try:
        chat = await get_openai_chat(
            session_id=f"grammar_{uuid.uuid4()}",
            system_message=f"You are an expert language teacher. Create comprehensive grammar lessons with clear explanations, examples, and practice exercises."
        )
        
        user_message = UserMessage(
            text=f"Create a grammar lesson about '{topic}' in {language}. Include: 1) Clear explanation of the concept, 2) 3-5 examples, 3) 3 practice exercises with answers. Format it clearly."
        )
        
        response = await chat.send_message(user_message)
        
        # Create grammar lesson (simplified parsing)
        lesson = GrammarLesson(
            user_id=user_id,
            language=language,
            topic=topic,
            explanation=response,
            examples=["Example 1", "Example 2", "Example 3"],  # Would be extracted from AI response
            exercises=[
                {"question": "Practice exercise 1", "answer": "Answer 1"},
                {"question": "Practice exercise 2", "answer": "Answer 2"},
                {"question": "Practice exercise 3", "answer": "Answer 3"}
            ]
        )
        
        lesson_dict = lesson.dict()
        await db.grammar_lessons.insert_one(lesson_dict)
        
        return lesson
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Grammar lesson generation failed: {str(e)}")

@app.get("/api/grammar/{user_id}", response_model=List[GrammarLesson])
async def get_user_grammar_lessons(user_id: str):
    lessons = await db.grammar_lessons.find({"user_id": user_id}).to_list(length=None)
    return [GrammarLesson(**lesson) for lesson in lessons]

# Learning Progress
@app.post("/api/sessions", response_model=LearningSession)
async def create_learning_session(session: LearningSession):
    session_dict = session.dict()
    await db.learning_sessions.insert_one(session_dict)
    return session

@app.put("/api/sessions/{session_id}")
async def update_learning_session(session_id: str, duration_minutes: int, progress_score: float, completed: bool = False):
    await db.learning_sessions.update_one(
        {"id": session_id},
        {"$set": {
            "duration_minutes": duration_minutes,
            "progress_score": progress_score,
            "completed": completed
        }}
    )
    return {"message": "Session updated successfully"}

@app.get("/api/sessions/{user_id}", response_model=List[LearningSession])
async def get_user_sessions(user_id: str):
    sessions = await db.learning_sessions.find({"user_id": user_id}).sort("created_at", -1).to_list(length=None)
    return [LearningSession(**session) for session in sessions]

# Language Support
@app.get("/api/languages")
async def get_supported_languages():
    return {
        "languages": [
            {"code": "en", "name": "English"},
            {"code": "es", "name": "Spanish"},
            {"code": "fr", "name": "French"},
            {"code": "de", "name": "German"},
            {"code": "it", "name": "Italian"},
            {"code": "pt", "name": "Portuguese"},
            {"code": "ru", "name": "Russian"},
            {"code": "zh", "name": "Chinese"},
            {"code": "ja", "name": "Japanese"},
            {"code": "ko", "name": "Korean"},
            {"code": "ar", "name": "Arabic"},
            {"code": "hi", "name": "Hindi"},
            {"code": "th", "name": "Thai"},
            {"code": "vi", "name": "Vietnamese"},
            {"code": "tr", "name": "Turkish"},
            {"code": "pl", "name": "Polish"},
            {"code": "nl", "name": "Dutch"},
            {"code": "sv", "name": "Swedish"},
            {"code": "da", "name": "Danish"},
            {"code": "no", "name": "Norwegian"}
        ]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)