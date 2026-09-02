# RealTime Chat Application 

A production-grade chat application built with the MERN stack, featuring Firebase/JWT authentication, invite-based contacts, real-time messaging via distributed Socket.IO, media sharing (images & voice notes) via Cloudinary, Redis caching, Kafka message queue for high-throughput ingestion, React Virtuoso for DOM virtualization, and a fully mobile-responsive UI.

# Preview
https://drive.google.com/file/d/15ZUT42StHXOY3WF1BUHO4nlwuoukDAPl/view?usp=sharing

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Redux Toolkit, Tailwind CSS 4, Socket.IO Client, React Virtuoso |
| Backend | Express 5, Node.js, Socket.IO, Multer, Cloudinary, JWT, bcryptjs |
| Database | MongoDB Atlas |
| Cache | Redis (ioredis) — Cache-aside pattern for reads, presence tracking via Sets |
| Message Queue | Apache Kafka (kafkajs) — Async write pipeline with manual offset commits |
| Auth | Firebase Auth (Google Sign-In) + custom JWT cookie |
| File Storage | Cloudinary (images, audio) via Multer temp uploads |
| Realtime | Socket.IO with `@socket.io/redis-adapter` for horizontal scaling |
| Infra | Docker Compose (Kafka + Zookeeper + Redis) |

---

## Architecture Overview

The system is split into three tiers. The React frontend communicates with a horizontally scalable Express backend over HTTP (REST) and WebSocket (Socket.IO). The backend is backed by MongoDB for persistence, Redis for caching and presence, Kafka for async message writes, and Cloudinary for media storage. Socket.IO uses the Redis Adapter so multiple backend instances can share socket events via Pub/Sub.

```mermaid
graph TB
    subgraph Client["Frontend - React + Vite :5173"]
        A[Login] --> B[Home Page]
        B --> C[Sidebar]
        B --> D["ChatWindow with Virtuoso"]
        C --> E[Invite Page]
        C --> F[Edit Profile]
    end

    

    subgraph Server1["Socket Server 1 - port 3001"]
        G[Express API]
        H[Socket.IO]
        I[Kafka Producer]
    end

    subgraph Server2["Socket Server 2 - port 3002"]
        G2[Express API]
        H2[Socket.IO]
        I2[Kafka Producer]
    end

    subgraph Worker["Kafka Consumer Worker"]
        W[messageConsumer.js]
    end

    subgraph Infra["Infrastructure"]
        R[(Redis)]
        K[Kafka Broker]
        M[(MongoDB Atlas)]
        CL[Cloudinary CDN]
        FB[Firebase Admin]
    end

    Client --> Server1
    Client --> Server2
    
    H -- "Pub/Sub Adapter" --> R
    H2 -- "Pub/Sub Adapter" --> R
    G -- "Cache reads" --> R
    G -- "Produce" --> K
    K -- "Consume batches" --> W
    W -- "insertMany + bulkWrite" --> M
    G -- "Direct fallback" --> M
    G --> CL
    G --> FB
```

---

## MongoDB Schemas

Four collections power the application. `User` stores identity and profile data linked to Firebase UIDs. `Chat` tracks 1:1 conversations between two participants with a denormalized `lastMessage` for sidebar display. `Message` stores individual messages with support for text, image, and audio types plus a soft-delete flag. `Invite` manages the friend-request lifecycle with a compound unique index preventing duplicate requests.

```mermaid
erDiagram
    USER {
        ObjectId _id
        String username UK
        String email
        String firebaseUid UK
        String profilePic
        String about
        Date createdAt
        Date updatedAt
    }

    CHAT {
        ObjectId _id
        ObjectId[] participants FK
        String lastMessage
        Date createdAt
        Date updatedAt
    }

    MESSAGE {
        ObjectId _id
        ObjectId chatId FK
        ObjectId senderId FK
        String text
        String messageType "text | image | audio"
        String fileUrl
        Boolean deleted
        String status "Sent | Delivered | Read"
        Date createdAt
    }

    INVITE {
        ObjectId _id
        ObjectId sender FK
        ObjectId receiver FK
        String status "pending | accepted | rejected"
        Date createdAt
    }

    USER ||--o{ CHAT : participates
    CHAT ||--o{ MESSAGE : contains
    USER ||--o{ MESSAGE : sends
    USER ||--o{ INVITE : sends
    USER ||--o{ INVITE : receives
```

---

## All API Endpoints

### 1. Auth Routes — `/api/auth`

Firebase Google Sign-In is the primary auth method. The backend verifies the Firebase ID token, finds or creates the user in MongoDB, generates a custom JWT, and sets it as an httpOnly cookie for all subsequent API calls.

| Method | Endpoint | Middleware | Controller | What it does | Key Mongo Query |
|--------|----------|-----------|------------|-------------|----------------|
| POST | `/api/auth/firebase` | `verifyFirebaseToken`, `upload.single("profilePic")` | `firebaseAuth` | Firebase Google Sign-In → find or create user → set JWT cookie | `User.findOne({ firebaseUid })`, `User.findOne({ email })`, `User.create({...})` |

---

### 2. User Routes — `/api/all`

User routes handle the friends list, profile editing, and user search. The `getallusers` endpoint only returns users with accepted invites, mimicking WhatsApp's contact-based model. Search checks invite status per result to show "Add Friend", "Pending", or "Accepted" labels.

| Method | Endpoint | Middleware | Controller | What it does | Key Mongo Query |
|--------|----------|-----------|------------|-------------|----------------|
| GET | `/api/all/users` | `protectRoute` | `getallusers` | Get accepted friends list (cached 5 min) | `Invite.find({ $or: [{ sender, status:"accepted" }, { receiver, status:"accepted" }] })` → `User.find({ _id: { $in: friendIds } })` |
| PATCH | `/api/all/update` | `protectRoute`, `upload.single("profilePic")` | `editProfile` | Update username, about, profilePic (Cloudinary) | `User.findOne({ email })` → `User.findByIdAndUpdate(id, updateData, { new: true })` |
| GET | `/api/all/search?query=` | `protectRoute` | `searchuser` | Search users by username or email, returns invite status | `User.find({ $or: [{ username: { $regex } }, { email: { $regex } }], _id: { $ne } })` → `Invite.findOne({ $or: [...] })` per user |

---

### 3. Chat Routes — `/chat`

Chat routes manage 1:1 conversations. Creating a chat first checks if one already exists between the two participants to avoid duplicates. The chat list is sorted by `updatedAt` descending so the most recent conversation appears at the top of the sidebar.

| Method | Endpoint | Middleware | Controller | What it does | Key Mongo Query |
|--------|----------|-----------|------------|-------------|----------------|
| POST | `/chat/create/chat` | `protectRoute` | `createchat` | Find existing or create 1:1 chat | `Chat.findOne({ participants: { $all: [me, receiver] } })` → `Chat.create({ participants })` |
| GET | `/chat/get/chats` | `protectRoute` | `getmychats` | Get all my chats sorted by latest activity (cached 2 min) | `Chat.find({ participants: myId }).populate("participants").sort({ updatedAt: -1 })` |

---

### 4. Message Routes — `/message`

The message controller is the most complex piece. When Kafka is available, `sendmessage` produces the message to the `chat_messages` topic and emits the socket event immediately for instant delivery. The Kafka consumer worker batch-writes to MongoDB asynchronously. If Kafka is down, it falls back to direct `Message.create()`. Message reads are cached in Redis with a 1-minute TTL.

| Method | Endpoint | Middleware | Controller | What it does | Key Mongo Query |
|--------|----------|-----------|------------|-------------|----------------|
| POST | `/message/send` | `protectRoute`, `upload.single("file")` | `sendmessage` | Produce to Kafka (or direct write fallback) → emit socket → return | `produceMessage("chat_messages", data)` or `Message.create({...})` |
| GET | `/message/get/:chatId` | `protectRoute` | `getMessages` | Fetch all messages in a chat (cached 1 min) | `Message.find({ chatId }).populate("senderId").sort({ createdAt: 1 })` |
| DELETE | `/message/delete/:messageId` | `protectRoute` | `deleteMessageForEveryone` | Soft-delete: set `deleted: true`, clear fileUrl, emit socket | `Message.findById(messageId)` → `message.save()` → emit `message_deleted` |

---

### 5. Invite Routes — `/api/invites`

The invite system gates who appears in a user's contact list. Sending an invite creates a `pending` record and emits a real-time socket notification. Accepting flips the status to `accepted` and invalidates both users' friends cache so the sidebar updates immediately.

| Method | Endpoint | Middleware | Controller | What it does | Key Mongo Query |
|--------|----------|-----------|------------|-------------|----------------|
| POST | `/api/invites/send` | `protectRoute` | `Inviteuser` | Send friend request → emit `receive_invite` socket event | `Invite.findOne({ $or: [...] })` → `Invite.create({...})` |
| GET | `/api/invites/my-invites` | `protectRoute` | `getmyinvites` | Get pending incoming invites | `Invite.find({ receiver: myId, status: "pending" }).populate("sender")` |
| PATCH | `/api/invites/respond` | `protectRoute` | `respondToInvite` | Accept or decline invite → emit `invite_accepted` socket | `Invite.findById(inviteId)` → `invite.save()` or `Invite.findByIdAndDelete()` |

---

## Redis Caching Layer

Redis serves two purposes: a cache-aside layer for database reads and a distributed presence store for online users. Every protected API call first checks Redis before hitting MongoDB. When data is mutated, the relevant cache keys are invalidated using pipeline deletes in a single round-trip.

```mermaid
flowchart LR
    A[API Request] --> B{Redis Cache Hit?}
    B -- Yes --> C[Return Cached Data]
    B -- No --> D[Query MongoDB]
    D --> E[Store in Redis with TTL]
    E --> C

    F[Mutation - send/delete/edit] --> G[Write to MongoDB]
    G --> H["delCache(keys...)"]
    H --> I[Next read fetches fresh data]
```

| Cache Key | TTL | Set In | Invalidated In |
|-----------|-----|--------|----------------|
| `user:{userId}` | 10 min | `protectRoute` middleware | `editProfile` |
| `friends:{userId}` | 5 min | `getallusers` | `respondToInvite` (both users) |
| `chats:{userId}` | 2 min | `getmychats` | `createchat`, `sendmessage`, `deleteMessage` |
| `messages:{chatId}` | 1 min | `getMessages` | `sendmessage`, `deleteMessage` |
| `online_users` (Set) | ∞ | Socket `join` event | Socket `disconnect` event |

---

## Kafka Message Queue

Kafka decouples message reception from database persistence. Instead of blocking the API response while MongoDB writes complete, the controller produces a message to the `chat_messages` topic and responds instantly. A background consumer worker processes messages in batches using `insertMany` and `bulkWrite`, achieving much higher throughput. Offsets are committed manually only after the database write succeeds, guaranteeing zero message loss.

```mermaid
sequenceDiagram
    participant U as User
    participant API as Express API
    participant K as Kafka Broker
    participant IO as Socket.IO
    participant W as Consumer Worker
    participant DB as MongoDB

    U->>API: POST /message/send
    API->>API: Upload to Cloudinary if file
    API->>K: producer.send to chat_messages topic
    API->>IO: io.to(userId).emit receive_message
    API-->>U: 201 Created - instant response

    Note over K,W: Background Processing
    K->>W: eachBatch - deliver batch of messages
    W->>DB: Message.insertMany(batch)
    W->>DB: Chat.bulkWrite(lastMessage updates)
    W->>W: delCache(messages + chats keys)
    W->>K: commitOffsetsIfNecessary - only after DB success

    Note over API,DB: Fallback if Kafka is down
    API->>DB: Message.create(data) - direct write
```

---

## Distributed Socket.IO

A single Node.js process can handle roughly 10,000 concurrent WebSocket connections before memory and CPU bottleneck. By attaching the `@socket.io/redis-adapter`, multiple server instances share socket events via Redis Pub/Sub. When Server 1 emits `io.to(userId).emit("receive_message")`, the Redis Adapter forwards it to Server 2 where that user's socket actually lives. Online presence is tracked globally using a Redis Set (`SADD`/`SREM`/`SMEMBERS`).

```mermaid
flowchart TB
    subgraph "Server 1 - port 3001"
        S1[Socket.IO Instance]
        U1["User A (connected here)"]
    end

    subgraph "Server 2 - port 3002"
        S2[Socket.IO Instance]
        U2["User B (connected here)"]
    end

    subgraph Redis
        PS[Pub/Sub Channel]
        OS["online_users Set"]
    end

    U1 -- "sends message" --> S1
    S1 -- "io.to(userB).emit()" --> PS
    PS -- "forwards event" --> S2
    S2 -- "delivers to User B" --> U2

    S1 -- "SADD online_users userA" --> OS
    S2 -- "SADD online_users userB" --> OS
    S1 -- "SMEMBERS online_users" --> OS
```

---

## Socket.IO Events

Socket events handle all real-time interactions. Users join a room named after their `userId` on connection. All event routing uses room-based emissions (`io.to(userId)`) which automatically work across distributed servers via the Redis Adapter.

```mermaid
sequenceDiagram
    participant C1 as Client Sender
    participant S as Server
    participant C2 as Client Receiver

    Note over C1,S: Connection
    C1->>S: join(userId)
    S->>S: redis.sadd online_users userId
    S-->>C1: get_online_users
    S-->>C2: get_online_users

    Note over C1,C2: Messaging
    C1->>S: HTTP POST /message/send
    S->>S: Kafka produce + Socket emit
    S-->>C1: receive_message
    S-->>C2: receive_message

    Note over C1,C2: Typing Indicators
    C1->>S: typing
    S-->>C2: user_typing
    C1->>S: stop_typing
    S-->>C2: user_stop_typing

    Note over C1,C2: Read Receipts
    C2->>S: mark_as_read
    S->>S: Message.updateMany status to Read
    S-->>C1: messages_read_receipt

    Note over C1,C2: Delete Message
    C1->>S: HTTP DELETE /message/delete/:id
    S-->>C1: message_deleted
    S-->>C2: message_deleted

    Note over C1,C2: Invite System
    C1->>S: HTTP POST /api/invites/send
    S-->>C2: receive_invite
    C2->>S: HTTP PATCH /api/invites/respond
    S-->>C1: invite_accepted

    Note over C1,S: Disconnect
    C1->>S: disconnect
    S->>S: fetchSockets check + redis.srem
    S-->>C2: get_online_users
```

| Event | Direction | Payload | Purpose |
|-------|-----------|---------|---------|
| `join` | Client→Server | `userId` | Join user room + add to Redis `online_users` Set |
| `get_online_users` | Server→All | `string[]` | Broadcast updated online user IDs from `SMEMBERS` |
| `receive_message` | Server→Room | Populated Message object | New message delivery to both participants |
| `typing` | Client→Server | `{ chatId, senderId, receiverId }` | Forward typing indicator |
| `user_typing` | Server→Client | `{ chatId, senderId }` | Display "typing..." bubble |
| `stop_typing` / `user_stop_typing` | Bidirectional | `{ chatId, senderId }` | Remove typing indicator |
| `mark_as_read` | Client→Server | `{ chatId, readerId, senderId }` | Bulk update messages to "Read" status |
| `messages_read_receipt` | Server→Client | `{ chatId }` | Flip ticks to blue for sender |
| `message_deleted` | Server→Room | `{ messageId, chatId, lastMessage }` | Remove/mask deleted message on both screens |
| `receive_invite` | Server→Client | Invite object with sender info | Show new invite notification |
| `invite_accepted` | Server→Client | Acceptor user data | Update search results and refetch friends |

---

## Frontend Component Map

The frontend uses React 19 with Redux Toolkit for auth state and React Router 7 for page routing. The `ChatWindow` component uses React Virtuoso to virtualize the message list, only rendering DOM nodes for visible messages. This keeps memory usage flat and scroll performance smooth even with thousands of messages in a conversation.

```mermaid
graph TD
    App["App.jsx - Routes + ToastContainer"]
    App --> Home["Home.jsx - Responsive Layout"]
    App --> Login["Login.jsx - Firebase Google Auth"]
    App --> Register["Register.jsx"]
    App --> EditProfile["EditProfile.jsx - WhatsApp-style profile editor"]
    App --> InvitePage["Invite.jsx - Search users + send/accept invites"]

    Home --> Sidebar["Sidebar.jsx - Contact list sorted by last message"]
    Home --> ChatWindow["ChatWindow.jsx - Virtuoso virtualized message list"]

    ChatWindow --> EmojiPicker["Emoji Picker - Inline grid popup"]
    ChatWindow --> VoiceRecorder["Voice Recorder - MediaRecorder API"]
    ChatWindow --> ImageUpload["Image Upload - FormData + Cloudinary"]
    ChatWindow --> VoicePlayer["VoiceMessagePlayer - Custom audio player"]
    ChatWindow --> DetailsPanel["Contact Details - Slide-out drawer"]
    ChatWindow --> DeleteAction["Delete for Everyone - Hover trash icon"]
```

---

## React Virtuoso Integration

Standard `.map()` rendering creates a DOM node for every message. In a chat with 10,000 messages, this means 10,000 DOM elements in memory, causing lag, high memory, and slow initial renders. React Virtuoso only renders the messages currently visible in the viewport and recycles DOM elements as the user scrolls. The typing indicator lives inside Virtuoso's `Footer` component, and a spacer `Header` provides top padding.

```mermaid
flowchart LR
    subgraph "Standard Rendering"
        A1["10,000 messages"] --> B1["10,000 DOM nodes"]
        B1 --> C1["Slow scroll + high memory"]
    end

    subgraph "Virtuoso Rendering"
        A2["10,000 messages"] --> B2["~15 visible DOM nodes"]
        B2 --> C2["Smooth 60fps scroll"]
    end
```

Scroll behavior is context-aware:
- **Switching chats**: Instant jump to bottom (`behavior: "auto"`) — no animation delay.
- **Receiving new message**: Smooth scroll to bottom (`behavior: "smooth"`) — natural feel.
- **followOutput="smooth"**: Virtuoso auto-scrolls to the newest message when the user is already near the bottom.

---

## Request Flow — Sending an Image Message

This diagram shows the complete lifecycle of an image message from the user clicking "Send" to both participants seeing the image bubble. Cloudinary upload happens synchronously (because we need the URL), but the MongoDB write is offloaded to Kafka for async batch processing.

```mermaid
sequenceDiagram
    participant U as User Browser
    participant R as React ChatWindow
    participant E as Express /message/send
    participant MU as Multer Middleware
    participant CL as Cloudinary
    participant K as Kafka
    participant IO as Socket.IO
    participant W as Consumer Worker
    participant DB as MongoDB

    U->>R: Select image file
    R->>R: Show preview thumbnail
    U->>R: Click Send
    R->>E: POST /message/send FormData
    E->>MU: Parse multipart file
    MU->>E: req.file available
    E->>CL: uploadToCloudinary
    CL-->>E: secure_url
    E->>K: producer.send chat_messages topic
    E->>IO: emit receive_message to all participants
    IO-->>R: receive_message event
    R->>R: Virtuoso appends image bubble
    E-->>U: 201 Created instant response

    Note over K,DB: Async background
    K->>W: Deliver batch
    W->>DB: Message.insertMany
    W->>DB: Chat.bulkWrite lastMessage
    W->>K: commitOffsets after success
```

---

## Authentication Flow

Firebase handles the OAuth complexity. The frontend opens a Google Sign-In popup via Firebase SDK, receives a Firebase ID token, and sends it to the backend. The backend verifies the token using Firebase Admin SDK, finds or creates the user in MongoDB (auto-generating a unique username if needed), mints a JWT, and sets it as an httpOnly cookie. Subsequent API calls are authenticated via the `protectRoute` middleware which extracts the JWT from the cookie or Authorization header and looks up the user (with Redis caching to avoid a MongoDB query on every request).

```mermaid
sequenceDiagram
    participant U as User
    participant FE as React Frontend
    participant FB as Firebase Auth
    participant BE as Express Backend
    participant RD as Redis
    participant DB as MongoDB

    U->>FE: Click Sign in with Google
    FE->>FB: signInWithPopup GoogleAuthProvider
    FB-->>FE: Firebase ID Token
    FE->>BE: POST /api/auth/firebase
    BE->>FB: admin.auth.verifyIdToken
    FB-->>BE: uid email picture name
    BE->>DB: User.findOne firebaseUid
    alt User exists
        DB-->>BE: user document
    else New user
        BE->>DB: User.create with unique username
        DB-->>BE: new user document
    end
    BE->>BE: generatetoken JWT
    BE->>RD: setCache user data 10min TTL
    BE->>BE: res.cookie token httpOnly
    BE-->>FE: success payload with user data + token
    FE->>FE: Store user in Redux + localStorage
    FE->>FE: Navigate to Home
```

---

## Mobile Responsive Behavior

On mobile screens (`<md` breakpoint), the sidebar and chat window are mutually exclusive. Tapping a contact hides the sidebar and renders the ChatWindow full-screen with a back arrow. Tapping the back arrow sets `selectedUser` to `null`, which hides the ChatWindow and shows the sidebar again. On desktop, both panels are rendered side-by-side using Tailwind's responsive grid classes.

```mermaid
stateDiagram-v2
    [*] --> SidebarView: App loads on mobile
    SidebarView --> ChatView: User clicks a contact
    ChatView --> SidebarView: User clicks Back arrow
    
    state SidebarView {
        [*] --> ShowSidebar
        ShowSidebar: Sidebar fills full screen
        ShowSidebar: ChatWindow is hidden
    }
    
    state ChatView {
        [*] --> ShowChat
        ShowChat: ChatWindow fills full screen
        ShowChat: Sidebar is hidden
        ShowChat: Back arrow visible in header
    }

    note right of SidebarView: On desktop both panels are shown side-by-side
```

---

## Key Middleware

Every protected request passes through `protectRoute`, which extracts the JWT from cookies or the Authorization header, verifies it, and looks up the user. The user lookup is cached in Redis for 10 minutes, eliminating a MongoDB query on every single API call. The Socket.IO instance is injected into every request via `req.io` so controllers can emit events without importing the socket server directly.

| Middleware | File | Purpose |
|-----------|------|---------|
| `protectRoute` | `auth.middleware.js` | JWT verify → Redis-cached `User.findById()` → attaches `req.user` |
| `verifyFirebaseToken` | `verifyFirebaseToken.js` | Firebase Admin `verifyIdToken()` → attaches `req.firebaseUser` |
| `upload` (Multer) | `multer.js` | `multer({ dest: "uploads/" })` — temp file storage before Cloudinary |
| Socket.IO injector | `server.js` (inline) | Attaches `req.io` to every request for socket emissions from controllers |

---

## Folder Structure

```
Chat-App/
├── docker-compose.yml               # Kafka + Zookeeper + Redis one-command setup
├── Backend/
│   ├── server.js                     # Express + Socket.IO + Redis Adapter + Kafka init
│   ├── .env                          # MONGODB_URI, JWT_SECRET, REDIS_URL, KAFKA_BROKER, Cloudinary keys
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                 # MongoDB connection
│   │   │   ├── redis.js              # ioredis client + getCache/setCache/delCache helpers
│   │   │   ├── kafka.js              # kafkajs client + producer + topic auto-creation
│   │   │   └── firebaseAdmin.js      # Firebase Admin SDK init
│   │   ├── controllers/
│   │   │   ├── auth.controller.js    # firebaseAuth (find/create user, set JWT cookie)
│   │   │   ├── users.controller.js   # getallusers (cached), editProfile, searchuser
│   │   │   ├── chat.controller.js    # createchat, getmychats (cached)
│   │   │   ├── message.controller.js # sendmessage (Kafka), getMessages (cached), deleteMessageForEveryone
│   │   │   └── Invite.controller.js  # Inviteuser, getmyinvites, respondToInvite
│   │   ├── workers/
│   │   │   └── messageConsumer.js    # Kafka eachBatch consumer → insertMany + bulkWrite + manual commits
│   │   ├── models/
│   │   │   ├── User.js              # firebaseUid, username, email, profilePic, about
│   │   │   ├── Chat.js              # participants[], lastMessage
│   │   │   ├── Message.js           # chatId, senderId, text, messageType, fileUrl, deleted, status
│   │   │   └── Invite.js            # sender, receiver, status + compound unique index
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js    # JWT protectRoute with Redis-cached user lookup
│   │   │   ├── verifyFirebaseToken.js
│   │   │   └── multer.js
│   │   ├── routes/
│   │   │   ├── auth.Router.js, chat.Routes.js, message.Router.js
│   │   │   ├── user.router.js, invite.router.js
│   │   └── utils/
│   │       ├── cloudinary.js         # uploadToCloudinary helper
│   │       └── generatetoken.js      # JWT sign helper
│   └── uploads/                      # Temp multer files (auto-deleted after Cloudinary upload)
│
└── Frontend/
    └── src/
        ├── App.jsx                   # Routes + ToastContainer
        ├── main.jsx                  # Redux Provider + BrowserRouter
        ├── pages/
        │   ├── Home.jsx              # Responsive sidebar + chat layout
        │   ├── Login.jsx, Register.jsx
        ├── components/
        │   ├── Sidebar/Sidebar.jsx   # Contact list + search + sorted chats
        │   ├── ChatWindow/ChatWindow.jsx  # Virtuoso-virtualized messages + emoji + recording + images + delete + details
        │   ├── EditProfile.jsx       # WhatsApp-style profile editor
        │   └── Invite.jsx            # Search + send/accept invites
        ├── services/socket.js        # Socket.IO client singleton
        ├── app/store.js              # Redux store
        └── features/                 # Redux slices (auth)
```


