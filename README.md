# TaskBridge 🚀

TaskBridge is a production-ready, multi-role task allocation and management system built with the MERN stack. It features real-time updates, role-specific dashboards, comprehensive analytics, and enterprise-level communication.

![TaskBridge Logo](https://github.com/Divyanshu-500/TaskBridge/raw/main/client/src/assets/logo.png) <!-- Note: Update with actual logo URL if available -->

## ✨ Features

- 🔐 **Secure Authentication**: JWT-based login, registration, and password recovery.
- 👥 **Multi-Role Dashboards**: Tailored experiences for Admins, Managers, and Members.
- 📋 **Project Management**: Create, assign, and track projects with ease.
- 🏗️ **Kanban Board**: Visual task management with drag-and-drop functionality.
- 📊 **Analytics & Reporting**: Insightful charts and PDF report generation.
- 🔔 **Real-time Notifications**: Instant updates via Socket.io.
- 📂 **File Management**: Secure file uploads integrated with Cloudinary.
- 🏢 **Organization Management**: Manage teams, departments, and user roles.
- 📜 **Audit Logs**: Detailed tracking of system activities for accountability.
- 📧 **Enterprise Emails**: SMTP-integrated professional email templates.

## 🛠️ Tech Stack

### Frontend
- **Framework**: React.js (Vite)
- **Styling**: Tailwind CSS, Headless UI
- **Icons**: Heroicons
- **Charts**: Recharts
- **State/Routing**: React Router, Context API
- **Real-time**: Socket.io-client
- **Drag & Drop**: React Beautiful DnD

### Backend
- **Environment**: Node.js, Express.js
- **Database**: MongoDB (Mongoose)
- **Authentication**: JSON Web Token (JWT), BcryptJS
- **Real-time**: Socket.io
- **Cloud Storage**: Cloudinary (via Multer)
- **Email Service**: Nodemailer (SMTP)
- **Job Scheduling**: Node-cron
- **Security**: Helmet, Express Rate Limit, Express Validator

## 🚀 Getting Started

### Prerequisites
- Node.js (v16+)
- MongoDB Atlas or local MongoDB instance
- Cloudinary Account (for file uploads)
- SMTP Server (for emails)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/Divyanshu-500/TaskBridge.git
   cd TaskBridge
   ```

2. **Server Setup**
   ```bash
   cd server
   npm install
   ```
   Create a `.env` file in the `server` directory and add your configurations:
   ```env
   PORT=5000
   MONGODB_URI=your_mongodb_uri
   JWT_SECRET=your_jwt_secret
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   SMTP_HOST=your_smtp_host
   SMTP_PORT=your_smtp_port
   SMTP_USER=your_smtp_user
   SMTP_PASS=your_smtp_pass
   ```

3. **Client Setup**
   ```bash
   cd ../client
   npm install
   ```
   Create a `.env` file in the `client` directory:
   ```env
   VITE_API_BASE_URL=http://localhost:5000/api
   VITE_SOCKET_URL=http://localhost:5000
   ```

### Running the Application

1. **Start the Server** (from `/server`)
   ```bash
   npm start
   ```

2. **Start the Client** (from `/client`)
   ```bash
   npm start
   ```

## 📁 Project Structure

```text
TaskBridge/
├── client/              # React frontend (Vite)
│   ├── src/
│   │   ├── components/  # Reusable UI components
│   │   ├── pages/       # Page views
│   │   ├── contexts/    # State management
│   │   └── api/         # API service layers
├── server/              # Node.js backend
│   ├── src/
│   │   ├── controllers/ # Request handlers
│   │   ├── models/      # Mongoose schemas
│   │   ├── routes/      # Express routes
│   │   ├── services/    # Business logic
│   │   └── middleware/  # Auth & Validation
└── README.md
```

## 🛡️ Security

TaskBridge implements several security measures:
- Role-Based Access Control (RBAC).
- Input validation and sanitization.
- Rate limiting to prevent brute-force attacks.
- Secure HTTP headers with Helmet.
- Environment variable protection.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---
Built with ❤️ by [Divyanshu](https://github.com/Divyanshu-500)
