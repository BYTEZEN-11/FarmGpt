<div align="center">

# 🌾 FarmGPT AI

### AI-Powered Multi-Agent Farming Assistant for Modern Agriculture

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![TanStack](https://img.shields.io/badge/TanStack-Start-FF4154?logo=react-query&logoColor=white)](https://tanstack.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)

[Features](#-features) • [Tech Stack](#-tech-stack) • [Getting Started](#-getting-started) • [Documentation](#-documentation) • [Contributing](#-contributing)

</div>

---

## 📖 Overview

**FarmGPT AI** is a cutting-edge, AI-native farming co-pilot designed to empower smallholder farmers with intelligent, data-driven insights. Built on a sophisticated multi-agent architecture, it provides real-time assistance for crop disease diagnosis, weather forecasting, market intelligence, and agricultural planning.

### 🎯 Problem Statement

Modern farmers face critical challenges in:
- **Disease Management**: Identifying and treating crop diseases quickly
- **Weather Planning**: Making informed decisions based on weather patterns
- **Market Intelligence**: Understanding price trends and optimal selling times
- **Resource Optimization**: Efficient use of fertilizers and irrigation
- **Government Schemes**: Accessing and applying for agricultural subsidies

### 💡 Our Solution

FarmGPT AI leverages advanced AI agents, each specialized in a specific agricultural domain, to provide:
- Instant crop disease diagnosis from photos
- Personalized weather advisories for farming activities
- Real-time market price analysis and recommendations
- Automated farm planning and resource management
- Simplified access to government agricultural schemes

---

## ✨ Features

### 🤖 Multi-Agent AI System
- **Disease Agent**: Computer vision-powered crop disease identification and treatment recommendations
- **Weather Agent**: Farming-specific weather forecasts with actionable insights
- **Market Agent**: Mandi price analysis and sell/hold recommendations
- **Government Agent**: Information on schemes like PM-KISAN, PMFBY, and KCC
- **Fertilizer Agent**: NPK scheduling and dosage recommendations
- **General Agent**: Conversational AI for general farming queries

### 🌿 Core Capabilities
- **🔍 Disease Scanner**: Upload crop photos for instant AI-powered diagnosis
- **💬 Smart Chat**: Multimodal conversations with image and text support
- **📊 Farm Planner**: AI-generated seasonal crop planning
- **🎯 Command Center**: Weekly action briefings for farm management
- **📈 Market Intelligence**: Real-time price trends and market analysis
- **🌦️ Weather Advisory**: Location-based weather forecasts for farming
- **📄 Report Generation**: Persistent, shareable farm reports

### 🔒 Enterprise-Grade Security
- Row-Level Security (RLS) for data isolation
- Role-based access control (RBAC)
- Secure authentication with Google OAuth
- Server-side validation and sanitization
- Rate limiting and abuse prevention

---

## 🛠️ Tech Stack

### Frontend
- **Framework**: React 19 with TypeScript 5
- **Routing**: TanStack Router (file-based)
- **State Management**: TanStack Query
- **UI Components**: shadcn/ui + Radix Primitives
- **Styling**: Tailwind CSS v4 with semantic tokens

### Backend
- **Runtime**: TanStack Start (SSR on Cloudflare Workers)
- **Database**: Supabase Postgres with RLS
- **Authentication**: Supabase Auth + Lovable Cloud Auth
- **AI Gateway**: Lovable AI Gateway
- **AI Model**: Google Gemini 3 Flash (multimodal)

### Infrastructure
- **Deployment**: Edge-optimized (Cloudflare Workers)
- **Type Safety**: End-to-end TypeScript
- **Code Quality**: ESLint + Prettier
- **Build Tool**: Vite 8

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 18+ or **Bun** latest
- **npm** or **bun** package manager
- **Git** for version control

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/NETIZEN-11/FARM-GPT-.git
cd FARM-GPT-
```

2. **Install dependencies**
```bash
npm install
# or
bun install
```

3. **Set up environment variables**
```bash
cp .env.example .env
```

Edit `.env` with your credentials:
```env
# Supabase Configuration
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
VITE_SUPABASE_PROJECT_ID=your_project_id
SUPABASE_URL=your_supabase_project_url
SUPABASE_PUBLISHABLE_KEY=your_publishable_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# AI & External Services
LOVABLE_API_KEY=your_lovable_api_key
WEATHERAPI_KEY=your_weatherapi_key
```

4. **Run the development server**
```bash
npm run dev
# or
bun dev
```

5. **Open your browser**
```
http://localhost:8080
```

### Building for Production

```bash
npm run build
npm run preview
```

---

## 📚 Documentation

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build optimized production bundle |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Run ESLint for code quality checks |
| `npm run format` | Format code with Prettier |
| `npm run typecheck` | Run TypeScript type checking |

### Project Structure

```
FARM-GPT-/
├── src/
│   ├── components/       # Reusable UI components
│   │   ├── farmgpt/      # App-specific components
│   │   └── ui/           # shadcn/ui primitives
│   ├── routes/           # File-based routing (TanStack Start)
│   ├── lib/              # Business logic & utilities
│   │   ├── agents/       # AI agent implementations
│   │   ├── ai/           # AI gateway integration
│   │   └── security/     # Security utilities
│   ├── hooks/            # Custom React hooks
│   ├── integrations/     # Third-party integrations
│   └── styles.css        # Global styles
├── supabase/             # Database migrations & schemas
├── public/               # Static assets
└── package.json          # Project dependencies
```

### Key Technologies

- **TanStack Start**: Modern full-stack React framework
- **Supabase**: Backend-as-a-Service with Postgres
- **Gemini AI**: Advanced multimodal AI capabilities
- **Cloudflare Workers**: Edge computing for low latency

---

## 🔐 Security

FarmGPT AI implements enterprise-grade security:

- **Authentication**: Multi-provider OAuth + email/password
- **Authorization**: Row-Level Security on all user data
- **Data Protection**: Encrypted connections and secure storage
- **Input Validation**: Zod schemas on all server functions
- **Rate Limiting**: Per-user, per-route token bucket limits
- **Audit Logging**: Comprehensive activity tracking

---

## 🤝 Contributing

We welcome contributions from the community! Here's how you can help:

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature/amazing-feature`
3. **Commit** your changes: `git commit -m 'Add amazing feature'`
4. **Push** to the branch: `git push origin feature/amazing-feature`
5. **Open** a Pull Request

### Development Guidelines

- Follow TypeScript best practices
- Write clean, self-documenting code
- Ensure type safety throughout
- Test your changes thoroughly
- Update documentation as needed

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](./LICENSE) file for details.

---

## 👥 Author & Maintainer

**NETIZEN-11**

- 🐙 GitHub: [@NETIZEN-11](https://github.com/NETIZEN-11)
- 📧 Email: [your-email@example.com](mailto:your-email@example.com)

---

## 🙏 Acknowledgments

Built with modern technologies:
- [React](https://react.dev/) - UI framework
- [TanStack](https://tanstack.com/) - Full-stack toolkit
- [Supabase](https://supabase.com/) - Backend platform
- [Google Gemini](https://ai.google.dev/) - AI capabilities
- [shadcn/ui](https://ui.shadcn.com/) - UI components
- [Tailwind CSS](https://tailwindcss.com/) - Styling

---

## 📞 Support

Need help? Here's how to get support:

- 🐛 **Bug Reports**: [Open an issue](https://github.com/NETIZEN-11/FARM-GPT-/issues)
- 💬 **Discussions**: [GitHub Discussions](https://github.com/NETIZEN-11/FARM-GPT-/discussions)
- 📧 **Email**: [your-email@example.com](mailto:your-email@example.com)

---

## 🌟 Star History

If you find this project useful, please consider giving it a ⭐ on GitHub!

---

<div align="center">

Made with ❤️ for farmers worldwide

**[⬆ Back to Top](#-farmgpt-ai)**

</div>
