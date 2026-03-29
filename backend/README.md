# 💬 Real-Time Chat Application - Backend API

A production-ready, scalable real-time chat application backend built with Node.js, Express, Socket.IO, MongoDB, and Redis.

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue.svg)](https://www.typescriptlang.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-6.0+-green.svg)](https://www.mongodb.com/)
[![Redis](https://img.shields.io/badge/Redis-7.0+-red.svg)](https://redis.io/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4.5+-black.svg)](https://socket.io/)

## 🚀 Features

### Core Features

- ✅ **Real-time Messaging** - Instant message delivery using WebSocket (Socket.IO)
- ✅ **User Authentication** - JWT-based secure authentication with refresh tokens
- ✅ **Direct & Group Chats** - Support for one-on-one and group conversations
- ✅ **File Sharing** - Upload and share images, documents, and audio files
- ✅ **Message Reactions** - React to messages with emojis
- ✅ **Read Receipts** - Track message delivery and read status
- ✅ **Typing Indicators** - Real-time typing notifications
- ✅ **Online Presence** - Track user online/offline status
- ✅ **Message Editing & Deletion** - Edit or delete sent messages
- ✅ **Reply to Messages** - Quote and reply to specific messages
- ✅ **Advanced Search** - Search messages with filters
- ✅ **Message Analytics** - Conversation statistics and insights

### Technical Features

- 🔒 **Security** - Password hashing, JWT tokens, input validation
- 📦 **Caching** - Redis for session management and performance
- ☁️ **Cloud Storage** - Cloudinary integration for file uploads
- 🔄 **Real-time Updates** - Socket.IO for instant notifications
- 📊 **Scalable Architecture** - Service layer pattern, modular design
- 🧪 **Error Handling** - Comprehensive error handling and logging
- 🎯 **TypeScript** - Full type safety across the application

---

## 🛠️ Tech Stack

### Core Technologies

- **Runtime:** Node.js 18+
- **Language:** TypeScript 5.0+
- **Framework:** Express.js
- **Real-time:** Socket.IO 4.5+

### Databases

- **Primary Database:** MongoDB 6.0+ (with Mongoose ODM)
- **Cache/Session Store:** Redis 7.0+

### Storage & Services

- **File Storage:** Cloudinary
- **Authentication:** JWT (jsonwebtoken)
- **Password Hashing:** bcryptjs

### Development Tools

- **Package Manager:** npm
- **Process Manager:** ts-node / nodemon
- **Code Quality:** ESLint, Prettier (optional)

---

## 📦 Installation

### Prerequisites

Make sure you have the following installed:

- Node.js 18+ ([Download](https://nodejs.org/))
- MongoDB 6.0+ ([Download](https://www.mongodb.com/try/download/community))
- Redis 7.0+ ([Download](https://redis.io/download))
- Git ([Download](https://git-scm.com/))

### Step 1: Clone Repository

```bash
git clone https://github.com/YOUR_USERNAME/chat-app-backend.git
cd chat-app-backend/backend
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Environment Configuration

Create a `.env` file in the `backend` directory:

```bash
cp .env.example .env
```

Update the `.env` file with your configuration:

```bash
# Server
NODE_ENV=development
PORT=5000

# Database
MONGODB_URI=mongodb://localhost:27017/chat-app

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d

# Cloudinary (Get from https://cloudinary.com/console)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Client URL (for CORS)
CLIENT_URL=http://localhost:3000
```

### Step 4: Start MongoDB & Redis

**macOS (Homebrew):**

```bash
brew services start mongodb-community
brew services start redis
```

**Linux (systemd):**

```bash
sudo systemctl start mongod
sudo systemctl start redis
```

**Windows:**

- Start MongoDB service from Services
- Start Redis server manually

### Step 5: Run the Application

**Development mode with hot reload:**

```bash
npm run dev
```

**Production build:**

```bash
npm run build
npm start
```

---

## 📚 API Documentation

### Base URL

```
http://localhost:5000/api
```

### Authentication Endpoints

#### Register User

```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "securepassword123"
}
```

**Response:**

```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "username": "johndoe",
    "email": "john@example.com",
    "avatar": null,
    "status": "offline"
  }
}
```

#### Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "securepassword123"
}
```

#### Get Current User

```http
GET /api/auth/me
Authorization: Bearer {token}
```

#### Logout

```http
POST /api/auth/logout
Authorization: Bearer {token}
```

---

### Conversation Endpoints

#### Create Conversation

```http
POST /api/conversations
Authorization: Bearer {token}
Content-Type: application/json

{
  "type": "direct",
  "participantIds": ["507f1f77bcf86cd799439012"]
}
```

#### Get All Conversations

```http
GET /api/conversations?page=1&limit=20
Authorization: Bearer {token}
```

#### Get Single Conversation

```http
GET /api/conversations/{conversationId}
Authorization: Bearer {token}
```

---

### Message Endpoints

#### Send Message

```http
POST /api/messages
Authorization: Bearer {token}
Content-Type: application/json

{
  "conversationId": "507f1f77bcf86cd799439013",
  "content": "Hello, how are you?",
  "type": "text"
}
```

#### Get Messages

```http
GET /api/messages/{conversationId}?page=1&limit=50
Authorization: Bearer {token}
```

#### Edit Message

```http
PUT /api/messages/{messageId}
Authorization: Bearer {token}
Content-Type: application/json

{
  "content": "Updated message content"
}
```

#### Delete Message

```http
DELETE /api/messages/{messageId}
Authorization: Bearer {token}
```

#### Add Reaction

```http
POST /api/messages/{messageId}/reactions
Authorization: Bearer {token}
Content-Type: application/json

{
  "emoji": "👍"
}
```

#### Search Messages

```http
GET /api/messages/search?search=hello&conversationId={id}
Authorization: Bearer {token}
```

---

### File Upload Endpoints

#### Upload Image

```http
POST /api/upload/image
Authorization: Bearer {token}
Content-Type: multipart/form-data

image: [binary file]
```

#### Upload Document

```http
POST /api/upload/file
Authorization: Bearer {token}
Content-Type: multipart/form-data

file: [binary file]
```

#### Upload Audio

```http
POST /api/upload/audio
Authorization: Bearer {token}
Content-Type: multipart/form-data

audio: [binary file]
```

---

## 🔌 WebSocket Events

### Client → Server

| Event               | Payload                             | Description            |
| ------------------- | ----------------------------------- | ---------------------- |
| `send_message`      | `{ conversationId, content, type }` | Send a message         |
| `typing_start`      | `{ conversationId }`                | Start typing indicator |
| `typing_stop`       | `{ conversationId }`                | Stop typing indicator  |
| `mark_as_read`      | `{ conversationId, messageIds }`    | Mark messages as read  |
| `add_reaction`      | `{ messageId, emoji }`              | Add emoji reaction     |
| `join_conversation` | `conversationId`                    | Join conversation room |

### Server → Client

| Event                 | Payload                                  | Description              |
| --------------------- | ---------------------------------------- | ------------------------ |
| `new_message`         | `{ message }`                            | New message received     |
| `message_edited`      | `{ messageId, content, editedAt }`       | Message was edited       |
| `message_deleted`     | `{ messageId, conversationId }`          | Message was deleted      |
| `user_typing`         | `{ userId, username, conversationId }`   | User is typing           |
| `user_stopped_typing` | `{ userId, conversationId }`             | User stopped typing      |
| `user_status_changed` | `{ userId, status }`                     | User went online/offline |
| `message_read`        | `{ conversationId, messageIds, readBy }` | Messages were read       |
| `reaction_added`      | `{ messageId, userId, emoji }`           | Reaction was added       |

---

## 🏗️ Project Structure

```
backend/
├── src/
│   ├── config/           # Configuration files
│   │   ├── database.ts   # MongoDB connection
│   │   ├── redis.ts      # Redis client
│   │   ├── socket.ts     # Socket.IO setup
│   │   └── cloudinary.ts # Cloudinary config
│   │
│   ├── controllers/      # Request handlers
│   │   ├── authController.ts
│   │   ├── conversationController.ts
│   │   ├── messageController.ts
│   │   └── uploadController.ts
│   │
│   ├── models/           # MongoDB schemas
│   │   ├── User.ts
│   │   ├── Conversation.ts
│   │   └── Message.ts
│   │
│   ├── routes/           # API routes
│   │   ├── auth.ts
│   │   ├── conversations.ts
│   │   ├── messages.ts
│   │   └── upload.ts
│   │
│   ├── services/         # Business logic
│   │   ├── authService.ts
│   │   ├── conversationService.ts
│   │   └── messageService.ts
│   │
│   ├── socket/           # Socket.IO handlers
│   │   ├── socketHandler.ts
│   │   ├── messageHandler.ts
│   │   ├── typingHandler.ts
│   │   ├── presenceHandler.ts
│   │   ├── reactionHandler.ts
│   │   └── roomHandler.ts
│   │
│   ├── middleware/       # Express middleware
│   │   ├── auth.ts
│   │   ├── socketAuth.ts
│   │   ├── errorHandler.ts
│   │   └── validation.ts
│   │
│   ├── utils/            # Utility functions
│   │   ├── logger.ts
│   │   ├── helpers.ts
│   │   └── messageAnalytics.ts
│   │
│   ├── types/            # TypeScript types
│   │   └── index.ts
│   │
│   └── server.ts         # Entry point
│
├── tests/                # Test files (future)
├── .env.example          # Environment variables template
├── .gitignore           # Git ignore rules
├── package.json         # Dependencies
├── tsconfig.json        # TypeScript config
└── README.md            # This file
```

---

## 🧪 Testing

### Manual Testing

Use the provided HTML test clients:

**Socket.IO Test Client:**

```bash
# Open in browser
open test-socket-client.html
```

**File Upload Test Client:**

```bash
# Open in browser
open test-file-upload.html
```

### API Testing with Postman

Import the Postman collections:

- `Chat-App-Auth.postman_collection.json`
- `Chat-App-Day2.postman_collection.json`

---

## 🚀 Deployment

### Using Docker (Recommended)

**Coming Soon:** Docker Compose configuration

### Manual Deployment (Railway/Render)

1. **Build the project:**

```bash
npm run build
```

2. **Set environment variables** on your hosting platform

3. **Start the server:**

```bash
npm start
```

### Environment Variables for Production

```bash
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/chat-app
REDIS_URL=redis://username:password@host:port
JWT_SECRET=your-production-secret-key-min-32-chars
CLOUDINARY_CLOUD_NAME=your_production_cloudinary
CLOUDINARY_API_KEY=your_key
CLOUDINARY_API_SECRET=your_secret
CLIENT_URL=https://your-frontend-domain.com
```

---

## 🔒 Security Considerations

- ✅ All passwords are hashed using bcrypt
- ✅ JWT tokens for authentication
- ✅ CORS configured properly
- ✅ Input validation and sanitization
- ✅ Rate limiting (recommended for production)
- ✅ Helmet.js for security headers
- ✅ Environment variables for sensitive data

### Recommended for Production:

- Add rate limiting middleware
- Implement request logging
- Set up monitoring (e.g., Sentry)
- Use HTTPS only
- Implement token refresh mechanism
- Add IP whitelisting for admin routes

---

## 📊 Performance Optimizations

- ✅ Redis caching for frequently accessed data
- ✅ Database indexing on frequently queried fields
- ✅ Pagination for large data sets
- ✅ Efficient Socket.IO room management
- ✅ Cloudinary for image optimization
- ✅ Connection pooling for MongoDB

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 👤 Author

**Mina Malak Habib**

- GitHub: [@MinaMalakH](https://github.com/MinaMalakH)
- Email: minamalak761@gmail.com
- LinkedIn: [Mina Malak](https://linkedin.com/in/minamalak1)

---

## 🙏 Acknowledgments

- Node.js and Express.js communities
- Socket.IO team for excellent real-time capabilities
- MongoDB and Redis teams
- Cloudinary for media management
- All contributors and testers

---

## 📞 Support

If you have any questions or need help with setup, please open an issue or contact me directly.

---

## 🗺️ Roadmap

### Planned Features

- [ ] Voice/Video calling
- [ ] Message forwarding
- [ ] User blocking
- [ ] Conversation muting
- [ ] Push notifications
- [ ] Message encryption
- [ ] Admin dashboard
- [ ] Rate limiting
- [ ] API versioning
- [ ] Comprehensive testing suite

---

## 📸 Screenshots

**Coming Soon:** Add screenshots of API responses and Socket.IO events

---

**Built with ❤️ using Node.js, TypeScript, and Socket.IO**
