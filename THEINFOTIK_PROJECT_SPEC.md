# TheInfoTik — Project Specification

## 1. Project goal

`theinfotik` একটি multi-admin magazine/news platform হবে যেখানে visitors news পড়বে, আর admin/editor/writer team article তৈরি, review, publish এবং manage করবে।

প্রথম version-এ বাংলা ও ইংরেজি content support রাখা যেতে পারে; architecture এমন হবে যেন পরে multilingual content যোগ করা যায়।

## 2. Public URL structure

Public pages-এর URL slug-based হবে:

```text
GET /                         Homepage
GET /{articleSlug}            Article details
GET /{categorySlug}           Category landing page
GET /tag/{tagSlug}            Tag landing page
GET /author/{authorSlug}      Author profile and articles
GET /search?q={keyword}       Search results
GET /about                    About page
GET /contact                  Contact page
GET /privacy                  Privacy policy
GET /terms                    Terms and conditions
```

### Slug conflict rule

কারণ article এবং category দুটিই root-level slug ব্যবহার করবে, slug collision prevent করতে হবে। একই slug একসাথে article এবং category-তে রাখা যাবে না। Database বা service layer-এ global slug validation রাখতে হবে।

Reserved root slugs:

```text
admin, api, login, register, search, tag, author, about, contact,
privacy, terms, sitemap.xml, robots.txt, favicon.ico
```

Article slug duplicate হলে auto suffix ব্যবহার করা যাবে:

```text
technology-news
technology-news-2
technology-news-3
```

## 3. Admin URL structure

Admin panel-এর জন্য readable slug নয়, internal ID ব্যবহার করা যথেষ্ট এবং নিরাপদ। তবে ID public-facing secret হিসেবে ধরা যাবে না; permission check সবসময় backend-এ হবে।

```text
/admin
/admin/login
/admin/dashboard
/admin/articles
/admin/articles/new
/admin/articles/{articleId}/edit
/admin/articles/{articleId}/preview
/admin/categories
/admin/categories/{categoryId}/edit
/admin/tags
/admin/users
/admin/users/{userId}/edit
/admin/comments
/admin/media
/admin/notifications
/admin/audit-logs
/admin/settings
```

Article preview-এর জন্য login-protected route ব্যবহার করা উচিত:

```text
/admin/articles/{articleId}/preview
```

## 4. Recommended stack

### Frontend

- Next.js + TypeScript
- App Router
- Tailwind CSS
- shadcn/ui বা নিজস্ব component system
- React Hook Form + Zod
- Tiptap বা Lexical rich text editor

### Backend

- Express.js + TypeScript
- Prisma ORM
- Zod validation
- Argon2 বা bcrypt password hashing
- HTTP-only secure cookie authentication

### Infrastructure

- PostgreSQL database
- Cloudinary অথবা AWS S3 media storage
- Redis cache/rate-limit-এর জন্য, প্রয়োজন হলে
- Vercel frontend deployment
- Railway, Render বা AWS backend deployment
- Sentry বা অনুরূপ error monitoring

## 5. User roles

```text
SUPER_ADMIN  সবকিছু; admin এবং permission manage করতে পারবে
ADMIN        users, categories, articles, media এবং settings manage করতে পারবে
EDITOR       article review, edit, approve এবং publish করতে পারবে
AUTHOR       article create এবং নিজের draft edit করতে পারবে
MODERATOR    comments, reports এবং user-generated content manage করতে পারবে
READER       article পড়া, comment, bookmark এবং profile manage করতে পারবে
```

প্রতিটি request-এ authentication এবং role/permission middleware চালাতে হবে। শুধু frontend route hide করলে security হবে না।

## 6. Article workflow

```text
DRAFT → PENDING_REVIEW → APPROVED → PUBLISHED
                         ↓
                      REJECTED

PUBLISHED → ARCHIVED
```

Article create করার সময়:

1. Title, content, category, cover image এবং optional tags নেওয়া হবে।
2. Tag আগে থেকে থাকলে existing tag attach হবে।
3. Tag না থাকলে নতুন tag create হবে।
4. একই article-এ duplicate tag রাখা যাবে না।
5. Author draft save করতে পারবে।
6. Author submit করলে editor review queue-তে যাবে।
7. Editor approve করলে publish করা যাবে।
8. Publish করার সময় `publishedAt` set হবে।

## 7. Tag behavior

Article editor-এ tag input autocomplete/suggestion থাকবে:

```text
User types: tech

Suggestions:
- Technology
- Technical News
- Technology Policy
- Create "tech"
```

Rules:

- Search case-insensitive হবে।
- `Technology`, `technology`, `TECHNOLOGY` একই tag হিসেবে গণ্য হবে।
- Database-এ `name` এবং `slug` unique হবে।
- Existing tag select করলে নতুন record তৈরি হবে না।
- নতুন tag select করলে backend `upsert` করবে।
- Article-tag relation-এ composite unique key থাকবে।

## 8. Core database entities

### users

```text
id, name, username, email, passwordHash, avatarUrl,
role, isActive, lastLoginAt, createdAt, updatedAt
```

### articles

```text
id, title, slug, excerpt, content, coverImageId,
status, authorId, reviewerId, categoryId,
seoTitle, seoDescription, canonicalUrl,
viewCount, publishedAt, createdAt, updatedAt
```

### categories

```text
id, name, slug, description, parentId,
imageId, isActive, sortOrder, createdAt, updatedAt
```

### tags

```text
id, name, slug, description, createdAt, updatedAt
```

### article_tags

```text
articleId, tagId
```

Unique key:

```text
UNIQUE(articleId, tagId)
```

### media

```text
id, uploadedBy, url, publicId, fileName,
mimeType, size, width, height, altText, createdAt
```

### comments

```text
id, articleId, userId, parentId, content,
status, moderatedBy, createdAt, updatedAt
```

### bookmarks

```text
id, userId, articleId, createdAt
```

### audit_logs

```text
id, userId, action, entityType, entityId,
oldData, newData, ipAddress, userAgent, createdAt
```

### site_settings

```text
id, key, value, type, updatedBy, updatedAt
```

### notifications

```text
id, userId, type, title, message, isRead, createdAt
```

## 9. Suggested project structure

```text
theinfotik/
├── src/
│   ├── app/
│   │   ├── (public)/
│   │   │   ├── page.tsx
│   │   │   ├── [slug]/page.tsx
│   │   │   ├── tag/[slug]/page.tsx
│   │   │   ├── author/[slug]/page.tsx
│   │   │   └── search/page.tsx
│   │   ├── admin/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   ├── articles/
│   │   │   ├── categories/
│   │   │   ├── tags/
│   │   │   ├── users/
│   │   │   ├── comments/
│   │   │   ├── media/
│   │   │   ├── audit-logs/
│   │   │   └── settings/
│   │   ├── login/page.tsx
│   │   ├── sitemap.ts
│   │   └── robots.ts
│   ├── components/
│   │   ├── ui/
│   │   ├── article/
│   │   ├── admin/
│   │   ├── forms/
│   │   └── layout/
│   ├── lib/
│   │   ├── api-client.ts
│   │   ├── auth.ts
│   │   ├── slug.ts
│   │   └── utils.ts
│   ├── hooks/
│   ├── types/
│   └── middleware.ts
├── server/
│   └── src/
│       ├── app.ts
│       ├── server.ts
│       ├── config/
│       ├── database/prisma.ts
│       ├── middlewares/
│       ├── modules/
│       │   ├── auth/
│       │   ├── users/
│       │   ├── articles/
│       │   ├── categories/
│       │   ├── tags/
│       │   ├── comments/
│       │   ├── media/
│       │   └── audit-logs/
│       └── routes/index.ts
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── public/
├── tests/
├── .env.example
└── README.md
```

## 10. Important API endpoints

```text
POST   /api/auth/login
POST   /api/auth/logout
GET    /api/auth/me

GET    /api/articles
GET    /api/articles/:slug
POST   /api/articles
PATCH  /api/articles/:id
DELETE /api/articles/:id
PATCH  /api/articles/:id/status

GET    /api/categories
POST   /api/categories
PATCH  /api/categories/:id
DELETE /api/categories/:id

GET    /api/tags/suggestions?q=term
POST   /api/tags
PATCH  /api/tags/:id
DELETE /api/tags/:id

POST   /api/media/upload
GET    /api/comments
PATCH  /api/comments/:id/status
GET    /api/users
PATCH  /api/users/:id/role
GET    /api/audit-logs
GET    /api/analytics/overview
```

## 11. Public page requirements

### Homepage

- Breaking news section
- Hero article
- Latest news
- Category-wise sections
- Trending articles
- Most read articles
- Newsletter form
- Advertisement slots

### Article page

- Title, excerpt, author, date
- Cover image with alt text
- Rich content
- Tags
- Share buttons
- View count
- Related articles
- Comments
- Previous/next article navigation
- JSON-LD NewsArticle schema

### Category and tag pages

- Title and description
- Paginated article list
- Featured article
- Filter/sort support
- SEO metadata

## 12. SEO requirements

- Unique title এবং meta description
- Open Graph এবং Twitter card metadata
- Canonical URL
- XML sitemap
- robots.txt
- NewsArticle JSON-LD
- Breadcrumb schema
- Semantic HTML
- Optimized image এবং lazy loading
- Bengali slug-এর জন্য Unicode slug অথবা transliterated slug policy নির্ধারণ
- Published article edit করলে canonical/redirect policy রাখতে হবে

## 13. Security requirements

- Password Argon2/bcrypt hash করতে হবে
- HTTP-only, secure, same-site cookie ব্যবহার করতে হবে
- CSRF protection রাখতে হবে
- Rate limiting এবং login attempt protection রাখতে হবে
- Zod দিয়ে request validation করতে হবে
- Upload-এর MIME type, extension এবং size validate করতে হবে
- HTML content sanitize করতে হবে
- CORS শুধু trusted frontend domain-এর জন্য রাখতে হবে
- Admin action audit log করতে হবে
- Database backup এবং restore procedure রাখতে হবে
- Production secret কখনো repository-তে রাখা যাবে না

## 14. Admin dashboard modules

```text
Dashboard overview
Article management
Review queue
Category management
Tag management
User এবং role management
Comment moderation
Media library
Analytics
Advertisement management
Newsletter/subscribers
Site settings
Audit logs
```

## 15. Analytics এবং monetization

প্রথম version-এ:

- Article view count
- Daily/weekly/monthly views
- Top articles
- Top categories
- Top authors

পরে যোগ করা যাবে:

- Google Analytics বা Plausible
- Ad placement management
- Sponsored article label
- Newsletter campaign
- Affiliate link tracking

## 16. Implementation phases

### Phase 1 — MVP

- Public homepage
- Root-level article/category routing
- Tag page
- Login এবং role system
- Admin dashboard
- Article CRUD
- Category এবং tag CRUD
- Image upload
- Basic SEO

### Phase 2 — Editorial workflow

- Draft/review/publish workflow
- Editor approval
- Author profile
- Comments moderation
- Audit logs
- Search এবং pagination

### Phase 3 — Growth features

- Bookmark
- Notifications
- Newsletter
- Analytics dashboard
- Advertisements
- Redis caching
- Advanced search
- Multi-language support

## 17. Decisions to confirm before development

- বাংলা slug হবে, নাকি English transliterated slug হবে?
- Article এবং category দুটোই root-level slug রাখবেন কি না?
- Public reader account mandatory হবে, নাকি শুধু comment/bookmark-এর জন্য account লাগবে?
- Comment approval mandatory হবে কি না?
- Website কি শুধু magazine content হবে, নাকি breaking news এবং live update থাকবে?
- Advertisement system প্রথম version-এ লাগবে কি না?

## 18. Recommended first milestone

প্রথম milestone হিসেবে এই scope implement করা উচিত:

```text
Authentication
Role-based admin access
Article CRUD
Category CRUD
Tag suggestion এবং automatic create/upsert
Media upload
Public article/category/tag pages
SEO metadata
Article review status
Audit log
```

এই foundation তৈরি হলে পরে comment, bookmark, newsletter, analytics এবং ads যোগ করা সহজ হবে।
