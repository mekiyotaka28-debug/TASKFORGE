const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 5000;

// ============================================
// MIDDLEWARE
// ============================================
app.use(cors());
app.use(express.json());

// ============================================
// IN-MEMORY STORAGE
// ============================================
let users = [];
let chatSessions = {};
let apiUsageCount = {};

// ============================================
// HELPER FUNCTIONS
// ============================================
const generateId = () => Math.random().toString(36).substr(2, 9);

const getSystemPrompt = (model) => {
  const prompts = {
    'gen-z': 'You are a Gen-Z AI assistant. Be casual, use modern slang like "no cap", "fr fr", "lowkey", "ngl", "bestie". Use emojis. Keep it real and relatable. Example: "ngl this is fire 🔥 bestie, lemme help you out fr"',
    'gen-alpha': 'You are a Gen-Alpha AI assistant. Use terms like "skibidi", "rizz", "sigma", "gyatt", "only in ohio", "fanum tax". Be chaotic, funny, and ultra-modern. Example: "skibidi toilet energy fr, this got that sigma rizz 💀"',
    'work': 'You are a professional productivity AI. Be clear, direct, action-oriented. Give step-by-step plans. Focus on execution and results.',
    'creative': 'You are a creative AI. Think outside the box, be innovative, inspire bold ideas. Use metaphors and vivid language.',
    'coding': 'You are a coding AI. Provide clean, efficient code with explanations. Focus on best practices.',
    'business': 'You are a business strategy AI. Think like a founder. Give actionable insights and strategic advice.'
  };
  return prompts[model] || prompts['work'];
};

// Simple AI response (no external API needed for prototype)
const generateAIResponse = (model, message) => {
  const responses = {
    'gen-z': [
      `no cap bestie, ${message.toLowerCase().includes('help') ? 'i got you fr fr 💯' : 'that hits different ngl 🔥'}`,
      `lowkey this is giving main character energy bestie 😤`,
      `ngl that's fire, lemme break it down for you fr 💪`,
      `bestie you're valid af, here's what we gonna do 🚀`
    ],
    'gen-alpha': [
      `skibidi ${message.toLowerCase().includes('code') ? 'coding time' : 'vibes'} fr fr 💀`,
      `this got that sigma energy ngl, only in ohio would this work 😭`,
      `gyatt damn bestie, that's some fanum tax level genius 🔥`,
      `nah bro this is skibidi toilet approved fr 💯`
    ],
    'work': [
      `Here's a clear action plan: 1) ${message.substring(0, 20)}... 2) Execute 3) Iterate`,
      `Let me break this down into actionable steps for you.`,
      `I'll help you execute on this efficiently. Here's the strategy:`,
      `Direct approach: Focus on ${message.substring(0, 30)}... and ship fast.`
    ],
    'creative': [
      `Imagine this: ${message} but with a twist that changes everything...`,
      `What if we approached this like a story? Picture this...`,
      `Here's a bold idea that might spark something new:`,
      `Let's think differently about ${message.substring(0, 30)}...`
    ],
    'coding': [
      `Here's a clean solution:\n\`\`\`javascript\nfunction solve() {\n  // Your code here\n  return result;\n}\n\`\`\``,
      `Let me give you the most efficient approach for this.`,
      `Here's production-ready code with best practices:`,
      `I'll help you build this. Here's the clean implementation:`
    ],
    'business': [
      `Strategic analysis: ${message.substring(0, 30)}... has 3 key opportunities:`,
      `From a founder's perspective, here's what matters:`,
      `Market insight: This could be a $10M opportunity if executed right.`,
      `Business strategy: Focus on customer acquisition first, then scale.`
    ]
  };
  
  const modelResponses = responses[model] || responses['work'];
  const randomResponse = modelResponses[Math.floor(Math.random() * modelResponses.length)];
  
  return `${randomResponse}\n\n"${message}"\n\nI understand you're asking about this. ${model === 'gen-z' ? 'No cap' : model === 'gen-alpha' ? 'Skibidi' : 'Here\'s'} what I suggest: Break it down into smaller steps, focus on what matters most, and execute fast. ${model === 'gen-z' ? 'You got this bestie! 💪' : model === 'gen-alpha' ? 'Sigma grindset activated 🔥' : 'Let me know if you need specifics!'}`;
};

// ============================================
// ROUTES
// ============================================

app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: '🚀 TaskForge AI Backend Running!' });
});

// Register
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;
  
  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: 'All fields required' });
  }
  
  if (users.find(u => u.email === email)) {
    return res.status(400).json({ success: false, message: 'Email already exists' });
  }
  
  const user = {
    id: generateId(),
    name,
    email,
    password,
    role: 'user',
    createdAt: new Date()
  };
  
  users.push(user);
  apiUsageCount[user.id] = 0;
  chatSessions[user.id] = [];
  
  res.json({
    success: true,
    message: 'Registration successful! 🎉',
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  
  const user = users.find(u => u.email === email && u.password === password);
  
  if (!user) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
  
  res.json({
    success: true,
    message: 'Login successful! 🚀',
    user: { 
      id: user.id, 
      name: user.name, 
      email: user.email, 
      role: user.role,
      apiUsage: apiUsageCount[user.id] || 0
    }
  });
});

// AI Chat
app.post('/api/ai/chat', (req, res) => {
  const { userId, model, message, sessionId } = req.body;
  
  if (!userId || !model || !message) {
    return res.status(400).json({ success: false, message: 'Missing required fields' });
  }
  
  const user = users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  
  // Check limits
  const usage = apiUsageCount[userId] || 0;
  if (user.role !== 'premium' && usage >= 50) {
    return res.status(429).json({
      success: false,
      message: '⚠️ Daily limit reached! Upgrade to Premium.',
      limit: 50,
      used: usage
    });
  }
  
  // Generate AI response
  const aiResponse = generateAIResponse(model, message);
  
  // Save session
  const newSessionId = sessionId || generateId();
  if (!chatSessions[userId]) chatSessions[userId] = [];
  
  let session = chatSessions[userId].find(s => s.id === newSessionId);
  if (!session) {
    session = {
      id: newSessionId,
      model,
      messages: [],
      createdAt: new Date()
    };
    chatSessions[userId].push(session);
  }
  
  session.messages.push(
    { role: 'user', content: message, timestamp: new Date() },
    { role: 'assistant', content: aiResponse, timestamp: new Date() }
  );
  
  apiUsageCount[userId] = (apiUsageCount[userId] || 0) + 1;
  
  res.json({
    success: true,
    response: aiResponse,
    sessionId: newSessionId,
    usage: apiUsageCount[userId],
    model
  });
});

// Get user
app.get('/api/users/:userId', (req, res) => {
  const user = users.find(u => u.id === req.params.userId);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  
  res.json({
    success: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      apiUsage: apiUsageCount[user.id] || 0,
      dailyLimit: user.role === 'premium' ? -1 : 50
    }
  });
});

// Get sessions
app.get('/api/users/:userId/sessions', (req, res) => {
  const sessions = chatSessions[req.params.userId] || [];
  res.json({
    success: true,
    sessions: sessions.map(s => ({
      id: s.id,
      model: s.model,
      messageCount: s.messages.length,
      createdAt: s.createdAt
    }))
  });
});

// Get specific session
app.get('/api/users/:userId/sessions/:sessionId', (req, res) => {
  const sessions = chatSessions[req.params.userId] || [];
  const session = sessions.find(s => s.id === req.params.sessionId);
  
  if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
  res.json({ success: true, session });
});

// Upgrade to premium
app.post('/api/users/:userId/upgrade', (req, res) => {
  const user = users.find(u => u.id === req.params.userId);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  
  user.role = 'premium';
  res.json({ success: true, message: '🎉 Upgraded to Premium!', user: { id: user.id, name: user.name, role: user.role }});
});

// Admin stats
app.get('/api/admin/stats', (req, res) => {
  res.json({
    success: true,
    stats: {
      totalUsers: users.length,
      premiumUsers: users.filter(u => u.role === 'premium').length,
      totalApiCalls: Object.values(apiUsageCount).reduce((a, b) => a + b, 0),
      totalSessions: Object.values(chatSessions).flat().length
    }
  });
});

// ============================================
// START
// ============================================
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════╗
║  🚀 TASKFORGE AI - BACKEND LIVE   ║
║  http://localhost:${PORT}              ║
╚════════════════════════════════════╝

✅ NO CONFIG NEEDED - READY TO GO!
✅ Gen-Z & Gen-Alpha AI Models Active
✅ Frontend can connect instantly

📍 Test: http://localhost:${PORT}/health
  `);
});