const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const cors = require('cors');
require('dotenv').config();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = express();
app.use(bodyParser.json());
app.use(cors());
app.use(express.static('public'));

// MongoDB Atlas Connection
const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is not defined. Check your .env file.');
  process.exit(1);
}

mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
  .then(() => console.log('Connected to MongoDB Atlas'))
  .catch(err => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });

// Schemas
const userSchema = new mongoose.Schema({
  email: { type: String, unique: true, required: true },
  password: { type: String, required: true },
  firstName: String,
  lastName: String,
  middleName: String,
  mobileNumber: String,
  dateOfBirth: Date,
  education: String,
  skills: [String],
  interests: [String],
  locationPreference: String,
  gender: { type: String, enum: ['Male', 'Female', 'Other'] },
  lastUpdated: Date,
  interviewResponses: [String]
});
const User = mongoose.model('User', userSchema);

const internshipSchema = new mongoose.Schema({
  title: String,
  organization: String,
  skills: [String],
  location: String,
  sector: String,
  stipend: Number,
  duration: String,
  postedDate: Date,
  genderPreference: { type: String, enum: ['Any', 'Male', 'Female'] },
  imageUrl: String
});
const Internship = mongoose.model('Internship', internshipSchema);

const schemeSchema = new mongoose.Schema({
  name: String,
  description: String,
  eligibility: String,
  amount: Number,
  link: String
});
const Scheme = mongoose.model('Scheme', schemeSchema);

const companySchema = new mongoose.Schema({
  name: String,
  description: String,
  internships: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Internship' }]
});
const Company = mongoose.model('Company', companySchema);

const ideaSchema = new mongoose.Schema({
  studentEmail: String,
  idea: String,
  project: String,
  submittedDate: Date
});
const Idea = mongoose.model('Idea', ideaSchema);

// Seed Data
const seedData = async () => {
  try {
    await Internship.deleteMany({});
    await User.deleteMany({});
    await Scheme.deleteMany({});
    await Company.deleteMany({});
    await Idea.deleteMany({});
    const now = new Date('2025-09-01T09:52:00Z'); // 03:22 PM IST
    const internships = await Internship.insertMany([
      { 
        title: 'Web Dev Intern', 
        organization: 'SkillBridge Solutions', 
        skills: ['HTML', 'CSS', 'JavaScript'], 
        location: 'Bangalore', 
        sector: 'IT', 
        stipend: 12000, 
        duration: '2 months', 
        postedDate: now, 
        genderPreference: 'Any', 
        imageUrl: 'https://internshala.com/static/images/tgs/homepage_trending/pgc/WEB_DEVELOPMENT_course_v7.png' 
      },
      { 
        title: 'Data Entry Intern', 
        organization: 'Data Solutions', 
        skills: ['Excel', 'Data Analysis'], 
        location: 'Mumbai', 
        sector: 'Data', 
        stipend: 9000, 
        duration: '1 month', 
        postedDate: now, 
        genderPreference: 'Any', 
        imageUrl: 'https://internshala.com/static/images/tgs/homepage_trending/pgc/DATA_SCIENCE_course_v7.png' 
      },
      { 
        title: 'Graphic Design Intern', 
        organization: 'Creative Minds', 
        skills: ['Adobe XD', 'Figma'], 
        location: 'Delhi', 
        sector: 'Design', 
        stipend: 10000, 
        duration: '2 months', 
        postedDate: now, 
        genderPreference: 'Any', 
        imageUrl: 'https://internshala.com/static/images/tgs/homepage_trending/pgc/GRAPHIC_DESIGN_course_v7.png' 
      },
      { 
        title: 'Marketing Intern', 
        organization: 'GrowFast', 
        skills: ['SEO', 'Content Writing'], 
        location: 'Chennai', 
        sector: 'Marketing', 
        stipend: 8000, 
        duration: '1.5 months', 
        postedDate: now, 
        genderPreference: 'Any', 
        imageUrl: 'https://internshala.com/static/images/tgs/homepage_trending/pgc/MARKETING_course_v7.png' 
      },
      { 
        title: 'IT Support Intern', 
        organization: 'TechHelp', 
        skills: ['Troubleshooting', 'Networking'], 
        location: 'Hyderabad', 
        sector: 'IT', 
        stipend: 11000, 
        duration: '2 months', 
        postedDate: now, 
        genderPreference: 'Any', 
        imageUrl: 'https://internshala.com/static/images/tgs/homepage_trending/pgc/IT_SUPPORT_course_v7.png' 
      }
    ]);
    await Scheme.insertMany([
      { 
        name: 'Youth Skill Internship', 
        description: 'Provides internships in IT, marketing, and design for 12th pass students.', 
        eligibility: '12th Pass', 
        amount: 6000, 
        link: 'https://pminternship.gov.in' 
      },
      { 
        name: 'Rural Dev Internship', 
        description: 'Supports rural youth with training in agriculture and tech.', 
        eligibility: '10th Pass', 
        amount: 5000, 
        link: 'https://pminternship.gov.in' 
      },
      { 
        name: 'Tech Pioneer Program', 
        description: 'Advanced tech internships for degree holders.', 
        eligibility: 'Degree', 
        amount: 8000, 
        link: 'https://pminternship.gov.in' 
      }
    ]);
    await Company.create({ 
      name: 'SkillBridge Solutions', 
      description: 'Skill-based internships for youth.', 
      internships: internships.map(i => i._id) 
    });
    console.log('Seed data initialized successfully');
  } catch (err) {
    console.error('Seed data error:', err.message);
  }
};
seedData();

// Request Coalescing Middleware
const requestCache = new Map();
const coalesceRequests = (keyFn) => async (req, res, next) => {
  const key = keyFn(req);
  if (requestCache.has(key)) {
    try {
      const cachedResponse = await requestCache.get(key);
      return res.json(cachedResponse);
    } catch (err) {
      requestCache.delete(key);
    }
  }
  const promise = new Promise((resolve, reject) => {
    req.resolve = resolve;
    req.reject = reject;
    next();
  });
  requestCache.set(key, promise);
  try {
    await promise;
  } finally {
    requestCache.delete(key);
  }
};

// Authentication Middleware
const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Input Sanitization
const sanitizeInput = (input) => {
  if (typeof input === 'string') {
    return input.replace(/[<>"'&]/g, '');
  }
  return input;
};

// Registration Route
app.post('/api/register', async (req, res) => {
  try {
    const { email, password, firstName, lastName, middleName, mobileNumber, dateOfBirth, education, skills, interests, locationPreference, gender } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    const sanitizedEmail = sanitizeInput(email);
    if (await User.findOne({ email: sanitizedEmail })) return res.status(400).json({ error: 'Email already registered' });
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ 
      email: sanitizedEmail, 
      password: hashedPassword, 
      firstName: sanitizeInput(firstName), 
      lastName: sanitizeInput(lastName), 
      middleName: sanitizeInput(middleName), 
      mobileNumber: sanitizeInput(mobileNumber), 
      dateOfBirth: new Date(dateOfBirth),
      education: sanitizeInput(education),
      skills: skills.map(s => sanitizeInput(s)),
      interests: interests.map(i => sanitizeInput(i)),
      locationPreference: sanitizeInput(locationPreference),
      gender: sanitizeInput(gender),
      lastUpdated: new Date('2025-09-01T09:52:00Z'),
      interviewResponses: []
    });
    await user.save();
    const token = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.json({ message: 'Account created successfully', token });
  } catch (err) {
    res.status(500).json({ error: 'Failed to register', message: err.message });
  }
});

// Login Route
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    const sanitizedEmail = sanitizeInput(email);
    const user = await User.findOne({ email: sanitizedEmail });
    if (!user) return res.status(400).json({ error: 'Invalid email' });
    if (!(await bcrypt.compare(password, user.password))) return res.status(400).json({ error: 'Invalid password' });
    const token = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.json({ message: 'Login successful', token });
  } catch (err) {
    res.status(500).json({ error: 'Failed to login', message: err.message });
  }
});

// Forgot Password Route (Basic Implementation)
app.post('/api/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    const sanitizedEmail = sanitizeInput(email);
    const user = await User.findOne({ email: sanitizedEmail });
    if (!user) return res.status(400).json({ error: 'User not found' });
    // In a real app, send email with reset link. For basic, return message.
    res.json({ message: 'Password reset link sent to your email (simulated)' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send reset link', message: err.message });
  }
});

// Profile Edit Route
app.post('/api/edit-profile', authenticate, async (req, res) => {
  try {
    const { education, skills, interests, locationPreference, gender } = req.body;
    const user = await User.findOne({ email: req.user.email });
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.education = sanitizeInput(education);
    user.skills = skills.map(s => sanitizeInput(s));
    user.interests = interests.map(i => sanitizeInput(i));
    user.locationPreference = sanitizeInput(locationPreference);
    user.gender = sanitizeInput(gender);
    user.lastUpdated = new Date('2025-09-01T09:52:00Z');
    await user.save();
    res.json({ message: 'Profile updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to edit profile', message: err.message });
  }
});

// Internship Route with Coalescing
app.get('/api/internships', authenticate, coalesceRequests((req) => {
  const { skills, location, stipend, gender } = req.query;
  return `internships:${skills || ''}:${location || ''}:${stipend || ''}:${gender || ''}`;
}), async (req, res) => {
  try {
    const { skills, location, stipend, gender } = req.query;
    let query = {};
    if (skills) query.skills = { $in: skills.split(',').map(s => sanitizeInput(s.trim())) };
    if (location) query.location = sanitizeInput(location);
    if (stipend) query.stipend = { $lte: parseInt(stipend) };
    if (gender && gender !== 'Any') query.genderPreference = sanitizeInput(gender);
    const internships = await Internship.find(query);
    req.resolve(internships);
    res.json(internships);
  } catch (err) {
    req.reject(err);
    res.status(500).json({ error: 'Failed to fetch internships', message: err.message });
  }
});

// Recommendations Route with Coalescing
app.get('/api/recommendations', authenticate, coalesceRequests((req) => `recommendations:${req.query.email}`), async (req, res) => {
  try {
    const email = sanitizeInput(req.query.email);
    const user = await User.findOne({ email });
    if (!user) {
      req.reject(new Error('User not found'));
      return res.status(404).json({ error: 'User not found' });
    }
    const internships = await Internship.find({
      skills: { $in: user.skills },
      location: user.locationPreference,
      genderPreference: { $in: [user.gender, 'Any'] }
    }).limit(5);
    req.resolve(internships);
    res.json(internships);
  } catch (err) {
    req.reject(err);
    res.status(500).json({ error: 'Failed to fetch recommendations', message: err.message });
  }
});

// Schemes Route
app.get('/api/schemes', authenticate, async (req, res) => {
  try {
    const schemes = await Scheme.find();
    res.json(schemes);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch schemes', message: err.message });
  }
});

// Resume Route
app.get('/api/resume/:email', authenticate, async (req, res) => {
  try {
    const email = sanitizeInput(req.params.email);
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({
      personalInfo: {
        email: user.email,
        education: user.education || 'Not specified',
        location: user.locationPreference || 'Not specified',
        gender: user.gender || 'Not specified'
      },
      skills: user.skills.join(', ') || 'None',
      interests: user.interests.join(', ') || 'None',
      lastUpdated: user.lastUpdated.toISOString()
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate resume', message: err.message });
  }
});

// Project Ideas Route
app.post('/api/ideas', authenticate, async (req, res) => {
  try {
    const { studentEmail, idea, project } = req.body;
    if (!studentEmail || !idea || !project) return res.status(400).json({ error: 'All fields are required' });
    const sanitizedEmail = sanitizeInput(studentEmail);
    const sanitizedIdea = sanitizeInput(idea);
    const sanitizedProject = sanitizeInput(project);
    const newIdea = new Idea({
      studentEmail: sanitizedEmail,
      idea: sanitizedIdea,
      project: sanitizedProject,
      submittedDate: new Date('2025-09-01T09:52:00Z')
    });
    await newIdea.save();
    res.json({ message: 'Idea submitted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit idea', message: err.message });
  }
});

// Interview Route (Enhanced Virtual Interview)
app.post('/api/interview', authenticate, async (req, res) => {
  try {
    const { email, response } = req.body;
    const sanitizedEmail = sanitizeInput(email);
    let user = await User.findOne({ email: sanitizedEmail });
    if (!user) {
      user = new User({ email: sanitizedEmail, lastUpdated: new Date('2025-09-01T09:52:00Z'), interviewResponses: [] });
      await user.save();
    }
    if (response) {
      user.interviewResponses.push(sanitizeInput(response));
      await user.save();
    }
    const questions = [
      'Tell me about yourself.',
      'What are your strengths?',
      'Why do you want this internship?',
      'Describe a challenge you faced.',
      'What skills do you bring?',
      'How do you handle stress?',
      'What are your career goals?',
      'Why should we hire you?',
      'What do you know about our organization?',
      'Any questions for us?'
    ];
    const currentQuestionIndex = user.interviewResponses.length;
    if (currentQuestionIndex >= questions.length) {
      return res.json({
        message: 'Interview complete',
        feedback: 'Great job! Your responses were clear and concise.',
        speakingSkills: 'Practice maintaining eye contact and clear enunciation.',
        finalScore: 85 // Out of 100
      });
    }
    let feedback = '';
    let speakingSkills = '';
    if (response) {
      feedback = response.length > 20 
        ? 'Good detail, but focus on relevance to the question.' 
        : 'Please provide more detail in your response.';
      speakingSkills = response.includes('?') 
        ? 'Engaging tone with questions, improve pacing.' 
        : 'Clear response, work on engaging the listener.';
    }
    res.json({
      nextQuestion: questions[currentQuestionIndex],
      feedback: feedback,
      speakingSkills: speakingSkills
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to process interview', message: err.message });
  }
});

// Start Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));