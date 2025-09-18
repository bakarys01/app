import React, { useState, useEffect } from 'react';
import './App.css';

const API_BASE_URL = process.env.REACT_APP_BACKEND_URL;

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState('home');
  const [languages, setLanguages] = useState([]);
  const [loading, setLoading] = useState(false);

  // Translation state
  const [translationText, setTranslationText] = useState('');
  const [fromLanguage, setFromLanguage] = useState('en');
  const [toLanguage, setToLanguage] = useState('es');
  const [translationResult, setTranslationResult] = useState(null);

  // Conversation state
  const [conversationMessage, setConversationMessage] = useState('');
  const [conversationHistory, setConversationHistory] = useState([]);
  const [conversationLanguage, setConversationLanguage] = useState('es');
  const [sessionId, setSessionId] = useState('');

  // Vocabulary state
  const [vocabularyWord, setVocabularyWord] = useState('');
  const [vocabularyItems, setVocabularyItems] = useState([]);

  // Grammar state
  const [grammarTopic, setGrammarTopic] = useState('');
  const [grammarLessons, setGrammarLessons] = useState([]);
  const [grammarLanguage, setGrammarLanguage] = useState('es');

  useEffect(() => {
    fetchLanguages();
    // Create a default user for demo
    const defaultUser = {
      id: 'demo-user-123',
      name: 'Demo User',
      native_language: 'en',
      target_languages: ['es', 'fr', 'de']
    };
    setCurrentUser(defaultUser);
    setSessionId(`session_${Date.now()}`);
  }, []);

  const fetchLanguages = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/languages`);
      const data = await response.json();
      setLanguages(data.languages);
    } catch (error) {
      console.error('Error fetching languages:', error);
    }
  };

  const handleTranslation = async () => {
    if (!translationText.trim()) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/translate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: translationText,
          from_language: fromLanguage,
          to_language: toLanguage
        })
      });
      
      const result = await response.json();
      setTranslationResult(result);
    } catch (error) {
      console.error('Translation error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleConversation = async () => {
    if (!conversationMessage.trim()) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/conversation?session_id=${sessionId}&user_id=${currentUser.id}&message=${encodeURIComponent(conversationMessage)}&language=${conversationLanguage}`, {
        method: 'POST'
      });
      
      const result = await response.json();
      setConversationHistory(prev => [...prev, result]);
      setConversationMessage('');
    } catch (error) {
      console.error('Conversation error:', error);
    } finally {
      setLoading(false);
    }
  };

  const addVocabularyWord = async () => {
    if (!vocabularyWord.trim()) return;
    
    setLoading(true);
    try {
      const vocabItem = {
        user_id: currentUser.id,
        word: vocabularyWord,
        translation: '',
        from_language: fromLanguage,
        to_language: toLanguage,
        definition: '',
        example_sentence: '',
        difficulty_level: 'beginner'
      };
      
      const response = await fetch(`${API_BASE_URL}/api/vocabulary`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(vocabItem)
      });
      
      const result = await response.json();
      setVocabularyItems(prev => [...prev, result]);
      setVocabularyWord('');
    } catch (error) {
      console.error('Vocabulary error:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateGrammarLesson = async () => {
    if (!grammarTopic.trim()) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/grammar/generate?user_id=${currentUser.id}&language=${grammarLanguage}&topic=${encodeURIComponent(grammarTopic)}`, {
        method: 'POST'
      });
      
      const result = await response.json();
      setGrammarLessons(prev => [...prev, result]);
      setGrammarTopic('');
    } catch (error) {
      console.error('Grammar lesson error:', error);
    } finally {
      setLoading(false);
    }
  };

  const getLanguageName = (code) => {
    const lang = languages.find(l => l.code === code);
    return lang ? lang.name : code;
  };

  const renderHome = () => (
    <div className="home-container">
      <div className="hero-section">
        <h1 className="hero-title">🌍 Universal Language Learning</h1>
        <p className="hero-subtitle">Learn any language from any language with AI-powered assistance</p>
        
        <div className="feature-grid">
          <div className="feature-card" onClick={() => setActiveTab('translate')}>
            <div className="feature-icon">🔄</div>
            <h3>Translation</h3>
            <p>Instant translation with detailed explanations</p>
          </div>
          
          <div className="feature-card" onClick={() => setActiveTab('conversation')}>
            <div className="feature-icon">💬</div>
            <h3>Conversation Practice</h3>
            <p>Chat with AI in your target language</p>
          </div>
          
          <div className="feature-card" onClick={() => setActiveTab('vocabulary')}>
            <div className="feature-icon">📚</div>
            <h3>Vocabulary Building</h3>
            <p>Build your word collection with AI explanations</p>
          </div>
          
          <div className="feature-card" onClick={() => setActiveTab('grammar')}>
            <div className="feature-icon">📝</div>
            <h3>Grammar Lessons</h3>
            <p>AI-generated grammar lessons and exercises</p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderTranslation = () => (
    <div className="feature-container">
      <h2>🔄 Translation</h2>
      
      <div className="language-selector">
        <select value={fromLanguage} onChange={(e) => setFromLanguage(e.target.value)}>
          {languages.map(lang => (
            <option key={lang.code} value={lang.code}>{lang.name}</option>
          ))}
        </select>
        <span className="arrow">→</span>
        <select value={toLanguage} onChange={(e) => setToLanguage(e.target.value)}>
          {languages.map(lang => (
            <option key={lang.code} value={lang.code}>{lang.name}</option>
          ))}
        </select>
      </div>
      
      <div className="input-section">
        <textarea
          value={translationText}
          onChange={(e) => setTranslationText(e.target.value)}
          placeholder="Enter text to translate..."
          rows="4"
        />
        <button onClick={handleTranslation} disabled={loading}>
          {loading ? 'Translating...' : 'Translate'}
        </button>
      </div>
      
      {translationResult && (
        <div className="result-section">
          <div className="translation-result">
            <h3>Translation:</h3>
            <p className="translated-text">{translationResult.translated_text}</p>
            {translationResult.explanation && (
              <div className="explanation">
                <h4>Explanation:</h4>
                <p>{translationResult.explanation}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const renderConversation = () => (
    <div className="feature-container">
      <h2>💬 Conversation Practice</h2>
      
      <div className="language-selector">
        <label>Practice Language:</label>
        <select value={conversationLanguage} onChange={(e) => setConversationLanguage(e.target.value)}>
          {languages.map(lang => (
            <option key={lang.code} value={lang.code}>{lang.name}</option>
          ))}
        </select>
      </div>
      
      <div className="conversation-history">
        {conversationHistory.map((conv, index) => (
          <div key={index} className="conversation-bubble">
            <div className="user-message">
              <strong>You:</strong> {conv.message}
            </div>
            <div className="ai-response">
              <strong>AI:</strong> {conv.response}
            </div>
            <div className="timestamp">{new Date(conv.timestamp).toLocaleTimeString()}</div>
          </div>
        ))}
      </div>
      
      <div className="input-section">
        <input
          type="text"
          value={conversationMessage}
          onChange={(e) => setConversationMessage(e.target.value)}
          placeholder={`Type your message in ${getLanguageName(conversationLanguage)}...`}
          onKeyPress={(e) => e.key === 'Enter' && handleConversation()}
        />
        <button onClick={handleConversation} disabled={loading}>
          {loading ? 'Sending...' : 'Send'}
        </button>
      </div>
    </div>
  );

  const renderVocabulary = () => (
    <div className="feature-container">
      <h2>📚 Vocabulary Building</h2>
      
      <div className="language-selector">
        <select value={fromLanguage} onChange={(e) => setFromLanguage(e.target.value)}>
          {languages.map(lang => (
            <option key={lang.code} value={lang.code}>{lang.name}</option>
          ))}
        </select>
        <span className="arrow">→</span>
        <select value={toLanguage} onChange={(e) => setToLanguage(e.target.value)}>
          {languages.map(lang => (
            <option key={lang.code} value={lang.code}>{lang.name}</option>
          ))}
        </select>
      </div>
      
      <div className="input-section">
        <input
          type="text"
          value={vocabularyWord}
          onChange={(e) => setVocabularyWord(e.target.value)}
          placeholder="Enter a word to learn..."
          onKeyPress={(e) => e.key === 'Enter' && addVocabularyWord()}
        />
        <button onClick={addVocabularyWord} disabled={loading}>
          {loading ? 'Adding...' : 'Add Word'}
        </button>
      </div>
      
      <div className="vocabulary-list">
        {vocabularyItems.map((item, index) => (
          <div key={index} className="vocabulary-item">
            <h4>{item.word}</h4>
            <p className="definition">{item.definition}</p>
            <span className="difficulty">{item.difficulty_level}</span>
          </div>
        ))}
      </div>
    </div>
  );

  const renderGrammar = () => (
    <div className="feature-container">
      <h2>📝 Grammar Lessons</h2>
      
      <div className="language-selector">
        <label>Language:</label>
        <select value={grammarLanguage} onChange={(e) => setGrammarLanguage(e.target.value)}>
          {languages.map(lang => (
            <option key={lang.code} value={lang.code}>{lang.name}</option>
          ))}
        </select>
      </div>
      
      <div className="input-section">
        <input
          type="text"
          value={grammarTopic}
          onChange={(e) => setGrammarTopic(e.target.value)}
          placeholder="Enter grammar topic (e.g., 'past tense', 'subjunctive mood')..."
          onKeyPress={(e) => e.key === 'Enter' && generateGrammarLesson()}
        />
        <button onClick={generateGrammarLesson} disabled={loading}>
          {loading ? 'Generating...' : 'Generate Lesson'}
        </button>
      </div>
      
      <div className="grammar-lessons">
        {grammarLessons.map((lesson, index) => (
          <div key={index} className="grammar-lesson">
            <h3>{lesson.topic}</h3>
            <div className="lesson-content">
              <pre>{lesson.explanation}</pre>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="App">
      <header className="app-header">
        <div className="nav-container">
          <div className="logo">🌍 LinguaAI</div>
          <nav className="nav-tabs">
            <button 
              className={activeTab === 'home' ? 'active' : ''} 
              onClick={() => setActiveTab('home')}
            >
              Home
            </button>
            <button 
              className={activeTab === 'translate' ? 'active' : ''} 
              onClick={() => setActiveTab('translate')}
            >
              Translate
            </button>
            <button 
              className={activeTab === 'conversation' ? 'active' : ''} 
              onClick={() => setActiveTab('conversation')}
            >
              Chat
            </button>
            <button 
              className={activeTab === 'vocabulary' ? 'active' : ''} 
              onClick={() => setActiveTab('vocabulary')}
            >
              Vocabulary
            </button>
            <button 
              className={activeTab === 'grammar' ? 'active' : ''} 
              onClick={() => setActiveTab('grammar')}
            >
              Grammar
            </button>
          </nav>
        </div>
      </header>

      <main className="main-content">
        {activeTab === 'home' && renderHome()}
        {activeTab === 'translate' && renderTranslation()}
        {activeTab === 'conversation' && renderConversation()}
        {activeTab === 'vocabulary' && renderVocabulary()}
        {activeTab === 'grammar' && renderGrammar()}
      </main>

      <footer className="app-footer">
        <p>Learn any language from any language with AI assistance 🚀</p>
      </footer>
    </div>
  );
}

export default App;