import { ArticleStatus, CommentStatus, NotificationType, PrismaClient, Role, SettingType } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "Password@123";

async function main() {
  console.log("Seeding TheInfoTik database...");
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const usersData: {
    name: string;
    username: string;
    email: string;
    role: Role;
    bio: string;
    avatarUrl?: string;
  }[] = [
    {
      name: "Nadia Rahman",
      username: "superadmin",
      email: "superadmin@theinfotik.com",
      role: Role.SUPER_ADMIN,
      bio: "Platform owner and chief administrator of TheInfoTik.",
      avatarUrl: "https://i.pravatar.cc/150?u=superadmin",
    },
    {
      name: "Imran Hossain",
      username: "admin",
      email: "admin@theinfotik.com",
      role: Role.ADMIN,
      bio: "Managing editor overseeing site operations.",
      avatarUrl: "https://i.pravatar.cc/150?u=admin",
    },
    {
      name: "Farhana Islam",
      username: "editor",
      email: "editor@theinfotik.com",
      role: Role.EDITOR,
      bio: "Senior editor covering technology, policy and business.",
      avatarUrl: "https://i.pravatar.cc/150?u=editor",
    },
    {
      name: "Rafiq Ahmed",
      username: "author",
      email: "author@theinfotik.com",
      role: Role.AUTHOR,
      bio: "Staff writer reporting on technology and the startup ecosystem.",
      avatarUrl: "https://i.pravatar.cc/150?u=author",
    },
    {
      name: "Sadia Noor",
      username: "moderator",
      email: "moderator@theinfotik.com",
      role: Role.MODERATOR,
      bio: "Community moderator keeping discussions healthy.",
      avatarUrl: "https://i.pravatar.cc/150?u=moderator",
    },
    {
      name: "Tanvir Hasan",
      username: "reader",
      email: "reader@theinfotik.com",
      role: Role.READER,
      bio: "News junkie and technology enthusiast.",
      avatarUrl: "https://i.pravatar.cc/150?u=reader",
    },
  ];

  const users: Record<string, { id: string }> = {};
  for (const user of usersData) {
    const saved = await prisma.user.upsert({
      where: { email: user.email },
      create: { ...user, passwordHash, isActive: true },
      update: { name: user.name, username: user.username, role: user.role, isActive: true, passwordHash },
      select: { id: true },
    });
    users[user.username] = saved;
  }

  const categoriesData = [
    { name: "Technology", slug: "technology", description: "Latest technology news, AI, gadgets and the digital economy.", sortOrder: 1, color: "tech" },
    { name: "Business", slug: "business", description: "Markets, economy, startups and corporate news.", sortOrder: 2, color: "business" },
    { name: "Sports", slug: "sports", description: "Cricket, football and everything from the world of sports.", sortOrder: 3, color: "sports" },
    { name: "Politics", slug: "politics", description: "National politics, elections and policy analysis.", sortOrder: 4, color: "politics" },
    { name: "Science", slug: "science", description: "Climate, space, research and innovation.", sortOrder: 5, color: "science" },
    { name: "Lifestyle", slug: "lifestyle", description: "Food, travel, culture and everyday living.", sortOrder: 6, color: "lifestyle" },
    { name: "World", slug: "world", description: "Global affairs and international headlines.", sortOrder: 7, color: "world" },
  ];

  const categories: Record<string, { id: string }> = {};
  for (const category of categoriesData) {
    const saved = await prisma.category.upsert({
      where: { slug: category.slug },
      create: {
        name: category.name,
        slug: category.slug,
        description: category.description,
        sortOrder: category.sortOrder,
        isActive: true,
      },
      update: { name: category.name, description: category.description, sortOrder: category.sortOrder, isActive: true },
      select: { id: true },
    });
    categories[category.slug] = saved;
  }

  const tagsData = [
    { name: "Technology", slug: "technology", description: "All things tech." },
    { name: "Artificial Intelligence", slug: "artificial-intelligence", description: "AI research, products and policy." },
    { name: "Startup", slug: "startup", description: "Startups and entrepreneurship." },
    { name: "Bangladesh", slug: "bangladesh", description: "News from Bangladesh." },
    { name: "Economy", slug: "economy", description: "Economic indicators and analysis." },
    { name: "Cricket", slug: "cricket", description: "Cricket news and match coverage." },
    { name: "Policy", slug: "policy", description: "Regulation and public policy." },
    { name: "Climate", slug: "climate", description: "Climate change and sustainability." },
    { name: "Culture", slug: "culture", description: "Arts, food and society." },
  ];
  const tags: Record<string, { id: string }> = {};
  for (const tag of tagsData) {
    const saved = await prisma.tag.upsert({
      where: { slug: tag.slug },
      create: tag,
      update: { name: tag.name, description: tag.description },
      select: { id: true },
    });
    tags[tag.slug] = saved;
  }

  const mediaItems = [
    { id: "seed-media-ai", fileName: "ai-technology.jpg", photo: "photo-1518770660439-4636190af475", altText: "Circuit board close-up representing artificial intelligence" },
    { id: "seed-media-business", fileName: "business-growth.jpg", photo: "photo-1454165804606-c3d57bc86b40", altText: "Business charts and financial reports on a desk" },
    { id: "seed-media-sports", fileName: "stadium-cricket.jpg", photo: "photo-1461896836934-ffe607ba8211", altText: "Floodlights over a sports stadium at dusk" },
    { id: "seed-media-politics", fileName: "parliament-building.jpg", photo: "photo-1529107386315-e1a2ed48a620", altText: "Government building with columns" },
    { id: "seed-media-climate", fileName: "solar-climate.jpg", photo: "photo-1509391366360-2e959784a276", altText: "Solar panels under a bright sky" },
    { id: "seed-media-food", fileName: "monsoon-food.jpg", photo: "photo-1504674900247-0877df9cc836", altText: "Traditional food spread on the table" },
    { id: "seed-media-world", fileName: "global-summit.jpg", photo: "photo-1521295121783-8a321d551ad2", altText: "World leaders at an international summit" },
  ];

  const media: Record<string, { id: string; url: string }> = {};
  for (const item of mediaItems) {
    const url = `https://images.unsplash.com/${item.photo}?auto=format&fit=crop&w=1200&q=80`;
    const saved = await prisma.media.upsert({
      where: { id: item.id },
      create: {
        id: item.id,
        uploadedBy: users.admin.id,
        url,
        publicId: item.id,
        fileName: item.fileName,
        mimeType: "image/jpeg",
        size: 240_000,
        width: 1200,
        height: 800,
        altText: item.altText,
      },
      update: { url, altText: item.altText, fileName: item.fileName },
      select: { id: true, url: true },
    });
    media[item.id] = saved;
  }

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000);

  const makeContent = (paragraphs: string[], heading?: string, bullets?: string[]) => `
    ${paragraphs.map((p) => `<p>${p}</p>`).join("\n    ")}
    ${heading ? `<h2>${heading}</h2>` : ""}
    ${bullets?.length ? `<ul>${bullets.map((b) => `<li>${b}</li>`).join("")}</ul>` : ""}
  `.trim();

  const articlesData: {
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    status: ArticleStatus;
    author: string;
    reviewer?: string;
    category: string;
    cover: string;
    tags: string[];
    publishedAt?: Date;
    viewCount: number;
    isBreaking?: boolean;
    isFeatured?: boolean;
    seoTitle?: string;
    seoDescription?: string;
  }[] = [
    {
      title: "How Artificial Intelligence Is Reshaping Bangladesh's Tech Industry",
      slug: "ai-reshaping-bangladesh-tech-industry",
      excerpt: "From Dhaka's startup hubs to rural fintech, a new wave of AI tools is changing how Bangladeshi companies build products and hire talent.",
      content: makeContent(
        [
          "Artificial intelligence has moved from research labs into everyday products across Bangladesh. Local startups are using machine learning for credit scoring, language tools and logistics while established companies experiment with customer service automation.",
          "Industry leaders say the biggest opportunity lies in building AI tools that understand Bangla and local market realities. Several universities have launched dedicated programs to train the next generation of engineers.",
        ],
        "What changes for startups",
        [
          "Faster product development with pre-trained models",
          "New roles in data annotation and prompt engineering",
          "Growing demand for responsible AI policies",
        ]
      ),
      status: ArticleStatus.PUBLISHED,
      author: "editor",
      reviewer: "admin",
      category: "technology",
      cover: "seed-media-ai",
      tags: ["technology", "artificial-intelligence", "startup", "bangladesh"],
      publishedAt: hoursAgo(2),
      viewCount: 1840,
      isBreaking: true,
      isFeatured: true,
      seoTitle: "AI in Bangladesh: Reshaping the Tech Industry",
      seoDescription: "Explore how AI startups and enterprises in Bangladesh are adopting machine learning and building local language tools.",
    },
    {
      title: "Bangladesh Economy Projected to Grow 6.2% This Fiscal Year",
      slug: "bangladesh-economy-growth-forecast",
      excerpt: "Strong export earnings and steady remittance inflows are expected to keep growth above 6%, according to a new economic outlook.",
      content: makeContent(
        [
          "Bangladesh's economy is on track to expand by 6.2 percent this fiscal year, driven by resilient garment exports and record remittances from overseas workers, a leading research institute said in its latest outlook.",
          "Economists cautioned that inflation and global trade uncertainty remain key risks, urging continued investment in energy and logistics infrastructure.",
        ],
        "Key drivers",
        ["Robust export demand", "Record remittance inflows", "Improved power supply"]
      ),
      status: ArticleStatus.PUBLISHED,
      author: "admin",
      reviewer: "editor",
      category: "business",
      cover: "seed-media-business",
      tags: ["economy", "bangladesh", "policy"],
      publishedAt: hoursAgo(4),
      viewCount: 1320,
      isBreaking: true,
    },
    {
      title: "Bangladesh Cricket: Five Young Stars to Watch This Season",
      slug: "bangladesh-cricket-young-stars",
      excerpt: "A new generation of cricketers is pushing for national selection with standout performances in domestic and franchise leagues.",
      content: makeContent(
        [
          "Bangladesh cricket is entering an exciting phase as several young players make their mark across formats. Selectors say competition for places has never been tougher.",
          "From express pacers to fearless middle-order batters, here are the rising talents fans should keep an eye on this season.",
        ],
        "The players to watch",
        ["A 21-year-old fast bowler clocking 145 kph", "A left-handed top-order batter with a first-class double century", "A wicketkeeper who has scored heavily in the domestic T20 league"]
      ),
      status: ArticleStatus.PUBLISHED,
      author: "editor",
      category: "sports",
      cover: "seed-media-sports",
      tags: ["cricket", "bangladesh"],
      publishedAt: hoursAgo(6),
      viewCount: 970,
    },
    {
      title: "Election Commission Announces Roadmap for National Polls",
      slug: "election-commission-national-polls-roadmap",
      excerpt: "The Election Commission has published a timeline for voter list updates and constituency delimitation ahead of the next general election.",
      content: makeContent(
        [
          "The Election Commission unveiled its roadmap for the upcoming national polls, detailing phases for voter list verification, dialogue with political parties and candidate nomination.",
          "Political analysts described the announcement as an important confidence-building step, while opposition parties called for broader consultations.",
        ],
        "Roadmap highlights",
        ["Voter list audit completed by spring", "Delimitation report published in the summer", "Nomination window announced 30 days before polling"]
      ),
      status: ArticleStatus.PUBLISHED,
      author: "author",
      reviewer: "editor",
      category: "politics",
      cover: "seed-media-politics",
      tags: ["policy", "bangladesh"],
      publishedAt: hoursAgo(9),
      viewCount: 760,
      isFeatured: true,
    },
    {
      title: "Dhaka Startups Lead the Way in Climate-Smart Technology",
      slug: "dhaka-startups-climate-smart-technology",
      excerpt: "Local founders are building solar microgrids, water sensors and flood forecasting tools for communities on the climate front line.",
      content: makeContent(
        [
          "A cluster of Dhaka-based startups is attracting international investment for climate solutions designed for South Asia. Their products range from pay-as-you-go solar systems to AI-driven flood early-warning networks.",
          "Founders say access to patient capital and clearer regulatory pathways would help them scale beyond pilot projects.",
        ],
        "Innovation areas",
        ["Off-grid solar microgrids", "Flood forecasting dashboards", "Low-cost air and water quality sensors"]
      ),
      status: ArticleStatus.PUBLISHED,
      author: "author",
      category: "science",
      cover: "seed-media-climate",
      tags: ["climate", "startup", "technology"],
      publishedAt: hoursAgo(13),
      viewCount: 610,
    },
    {
      title: "A Monsoon Food Guide to Dhaka's Old Town",
      slug: "monsoon-food-guide-dhaka-old-town",
      excerpt: "From steaming khichuri to spiced bhuna khichuri and seasonal hilsa, here is where to eat during the rainy season in Old Dhaka.",
      content: makeContent(
        [
          "The monsoon transforms Dhaka's Old Town into a city of steaming pots and open-air eateries. Locals know exactly where to find the best khichuri, hilsa and bharta when the rain sets in.",
          "Start your tasting trail in Nazira Bazaar and wind your way through the narrow lanes of Lalbagh. Come hungry and carry cash — most legendary stalls still do not take cards.",
        ],
        "Five dishes to try",
        ["Bhuna khichuri with beef", "Ilish machh bhaja", "Aloo bhorta with muri", "Chotpoti in the evening drizzle", "Feni and kulfi for dessert"]
      ),
      status: ArticleStatus.PUBLISHED,
      author: "admin",
      category: "lifestyle",
      cover: "seed-media-food",
      tags: ["culture", "bangladesh"],
      publishedAt: hoursAgo(20),
      viewCount: 540,
    },
    {
      title: "Global Leaders Agree on Framework for Responsible AI",
      slug: "global-leaders-responsible-ai-framework",
      excerpt: "Delegates at an international summit adopted a set of shared principles for testing, transparency and safety of advanced AI systems.",
      content: makeContent(
        [
          "World leaders and technology executives concluded a two-day summit with a framework for responsible AI development. The agreement calls for voluntary pre-deployment safety testing and shared transparency standards.",
          "The framework is not legally binding, but signatories committed to annual progress reports and to including developing nations in AI governance discussions.",
        ],
        "What the framework covers",
        ["Safety testing for frontier models", "Transparency reporting on training data", "International coordination on AI standards"]
      ),
      status: ArticleStatus.PUBLISHED,
      author: "editor",
      reviewer: "superadmin",
      category: "world",
      cover: "seed-media-world",
      tags: ["artificial-intelligence", "policy"],
      publishedAt: hoursAgo(28),
      viewCount: 820,
    },
    {
      title: "বাংলাদেশের প্রযুক্তি ভবিষ্যৎ: যে পাঁচ প্রযুক্তি বদলে দেবে জীবন",
      slug: "bangladesher-projukti-bhabishyat",
      excerpt: "কৃত্রিম বুদ্ধিমত্তা, সোলার এনার্জি ও ডিজিটাল পেমেন্ট — আগামী দশকে বাংলাদেশের দৈনন্দিন জীবন বদলে দিতে পারে যে পাঁচ প্রযুক্তি।",
      content: makeContent(
        [
          "বাংলাদেশে ইন্টারনেট ব্যবহারকারীর সংখ্যা দ্রুত বাড়ছে। এর সঙ্গে বাড়ছে ডিজিটাল পেমেন্ট, ই-কমার্স এবং কৃত্রিম বুদ্ধিমত্তাভিত্তিক সেবার ব্যবহার।",
          "বিশেষজ্ঞদের মতে, আগামী দশকে কৃষি, শিক্ষা, স্বাস্থ্যসেবা ও নগর ব্যবস্থাপনায় প্রযুক্তির প্রভাব সবচেয়ে বেশি হবে। সঠিক নীতিমালা ও দক্ষ জনশক্তি তৈরি করতে পারলে এই বদল সবার জন্য ইতিবাচক হবে।",
        ],
        "পাঁচটি গুরুত্বপূর্ণ প্রযুক্তি",
        ["কৃত্রিম বুদ্ধিমত্তা ও বাংলা ভাষা প্রসেসিং", "নবায়নযোগ্য জ্বালানি ও সোলার মাইক্রোগ্রিড", "মোবাইল ব্যাংকিং ও ডিজিটাল পেমেন্ট", "স্মার্ট কৃষি ও আবহাওয়া পূর্বাভাস", "স্বাস্থ্যসেবায় টেলিমেডিসিন"]
      ),
      status: ArticleStatus.PUBLISHED,
      author: "author",
      reviewer: "editor",
      category: "technology",
      cover: "seed-media-ai",
      tags: ["technology", "bangladesh", "artificial-intelligence"],
      publishedAt: hoursAgo(36),
      viewCount: 430,
    },
    {
      title: "Fintech Startup Raises Seed Round to Expand Across Bangladesh",
      slug: "fintech-startup-seed-round-expansion",
      excerpt: "The Dhaka-based payments startup plans to use the funding to reach merchants in 20 new districts and double its engineering team.",
      content: makeContent(
        [
          "A Dhaka-based fintech startup has raised a seed round led by regional venture funds to expand its merchant payments platform to 20 new districts.",
          "The company says it will invest in product development, fraud detection and merchant training over the next twelve months.",
        ]
      ),
      status: ArticleStatus.PENDING_REVIEW,
      author: "author",
      category: "business",
      cover: "seed-media-business",
      tags: ["startup", "economy"],
      viewCount: 0,
    },
    {
      title: "Behind the Scenes: Preparing for the Domestic T20 Final",
      slug: "domestic-t20-final-preparation",
      excerpt: "A draft feature looking at the training routines, tactics and team culture of the two sides contesting the domestic T20 final.",
      content: makeContent(
        [
          "This draft article explores how the two finalists prepared for the biggest match of the domestic season, from data-led field placements to recovery sessions.",
          "Interviews with coaches and players are being added before the piece is submitted for editorial review.",
        ]
      ),
      status: ArticleStatus.DRAFT,
      author: "author",
      category: "sports",
      cover: "seed-media-sports",
      tags: ["cricket"],
      viewCount: 0,
    },
    {
      title: "Five Street Food Markets Every Visitor Should Explore",
      slug: "five-street-food-markets-every-visitor-should-explore",
      excerpt: "An approved feature guiding readers through the most vibrant street food markets in Dhaka, Chattogram and Sylhet.",
      content: makeContent(
        [
          "Street food is one of the best ways to understand a city. This guide visits five markets that capture the diversity of Bangladeshi flavours.",
          "Each section includes practical tips on timing, hygiene, pricing and the dishes vendors are best known for.",
        ],
        "Markets in this guide",
        ["Nazira Bazaar, Dhaka", "Kazir Dewri, Chattogram", "Zindabazar, Sylhet", "New Market, Dhaka", "Station Road, Rajshahi"]
      ),
      status: ArticleStatus.APPROVED,
      author: "editor",
      reviewer: "admin",
      category: "lifestyle",
      cover: "seed-media-food",
      tags: ["culture", "bangladesh"],
      viewCount: 0,
    },
    {
      title: "Draft Analysis: Budget Priorities for the Coming Fiscal Year",
      slug: "budget-priorities-coming-fiscal-year",
      excerpt: "This article needs additional data and source verification before it can be resubmitted for review.",
      content: makeContent(
        [
          "The draft examines budget priorities proposed for the coming fiscal year and compares them with spending patterns from the previous three years.",
          "Editorial feedback requested updated GDP figures and interviews with two independent economists.",
        ]
      ),
      status: ArticleStatus.REJECTED,
      author: "author",
      reviewer: "editor",
      category: "politics",
      cover: "seed-media-politics",
      tags: ["economy", "policy"],
      viewCount: 0,
    },
  ];

  const articles: Record<string, { id: string }> = {};
  for (const item of articlesData) {
    const author = users[item.author];
    const data = {
      title: item.title,
      slug: item.slug,
      excerpt: item.excerpt,
      content: item.content,
      status: item.status,
      authorId: author.id,
      reviewerId: item.reviewer ? users[item.reviewer].id : null,
      categoryId: categories[item.category].id,
      coverImageId: media[item.cover].id,
      publishedAt: item.publishedAt ?? null,
      viewCount: item.viewCount,
      isBreaking: item.isBreaking ?? false,
      isFeatured: item.isFeatured ?? false,
      seoTitle: item.seoTitle ?? null,
      seoDescription: item.seoDescription ?? null,
    };
    const saved = await prisma.article.upsert({
      where: { slug: item.slug },
      create: data,
      update: data,
      select: { id: true },
    });
    await prisma.articleTag.deleteMany({ where: { articleId: saved.id } });
    for (const tagSlug of item.tags) {
      await prisma.articleTag.create({ data: { articleId: saved.id, tagId: tags[tagSlug].id } });
    }
    articles[item.slug] = saved;
  }

  // Sample comments (idempotent fixed ids)
  await prisma.comment.upsert({
    where: { id: "seed-comment-approved" },
    create: {
      id: "seed-comment-approved",
      articleId: articles["ai-reshaping-bangladesh-tech-industry"].id,
      userId: users.reader.id,
      content: "Great overview! Would love to read more about local Bangla language models.",
      status: CommentStatus.APPROVED,
      moderatedBy: users.moderator.id,
    },
    update: {},
  });
  await prisma.comment.upsert({
    where: { id: "seed-comment-pending" },
    create: {
      id: "seed-comment-pending",
      articleId: articles["bangladesh-economy-growth-forecast"].id,
      userId: users.reader.id,
      content: "How does this forecast account for global inflation?",
      status: CommentStatus.PENDING,
    },
    update: {},
  });

  // Bookmarks
  await prisma.bookmark.upsert({
    where: { userId_articleId: { userId: users.reader.id, articleId: articles["bangladesh-economy-growth-forecast"].id } },
    create: { userId: users.reader.id, articleId: articles["bangladesh-economy-growth-forecast"].id },
    update: {},
  });

  // Article view samples for analytics (last 30 days)
  const publishedArticles = articlesData.filter((a) => a.status === ArticleStatus.PUBLISHED);
  for (let day = 0; day < 30; day += 1) {
    for (let i = 0; i < 4; i += 1) {
      const item = publishedArticles[(day + i) % publishedArticles.length];
      const id = `seed-view-${day}-${i}`;
      await prisma.articleView.upsert({
        where: { id },
        create: {
          id,
          articleId: articles[item.slug].id,
          createdAt: new Date(now - day * 24 * 60 * 60 * 1000 - i * 60 * 60 * 1000),
        },
        update: {},
      });
    }
  }

  // Notifications
  await prisma.notification.upsert({
    where: { id: "seed-notification-welcome" },
    create: {
      id: "seed-notification-welcome",
      userId: users.author.id,
      type: NotificationType.SYSTEM,
      title: "Welcome to TheInfoTik",
      message: "Your author account is ready. Start a draft or submit a story for review.",
    },
    update: {},
  });

  // Newsletter subscriber
  await prisma.newsletterSubscriber.upsert({
    where: { email: "reader@theinfotik.com" },
    create: { email: "reader@theinfotik.com" },
    update: { isActive: true },
  });

  // Public site settings
  const settings: { key: string; value: string; type: SettingType }[] = [
    { key: "site_title", value: "TheInfotik", type: SettingType.STRING },
    { key: "site_tagline", value: "Your source of information", type: SettingType.STRING },
    {
      key: "site_description",
      value: "Read the latest news from Bangladesh and around the world — technology, business, sports, politics, science and lifestyle.",
      type: SettingType.TEXT,
    },
    { key: "site_keywords", value: "Bangladesh news, technology, business, sports, TheInfotik", type: SettingType.STRING },
    { key: "newsletter_title", value: "Stay informed with TheInfoTik", type: SettingType.STRING },
    { key: "newsletter_description", value: "Get the day's top stories delivered to your inbox every morning.", type: SettingType.TEXT },
    { key: "contact_email", value: "news@theinfotik.example", type: SettingType.STRING },
    { key: "contact_phone", value: "+880 2 1000 0000", type: SettingType.STRING },
    { key: "contact_address", value: "14 Dhanmondi Avenue, Dhaka 1209, Bangladesh", type: SettingType.STRING },
    { key: "ads_enabled", value: "true", type: SettingType.BOOLEAN },
    { key: "footer_text", value: "Headlines from Bangladesh and around the world — reported daily.", type: SettingType.TEXT },
  ];
  for (const setting of settings) {
    await prisma.siteSetting.upsert({
      where: { key: setting.key },
      create: { ...setting, updatedBy: users.admin.id },
      update: { value: setting.value, type: setting.type, updatedBy: users.admin.id },
    });
  }

  console.log("Seed complete.");
  console.log("Demo accounts (password for all: Password@123):");
  for (const user of usersData) console.log(`  ${user.role.padEnd(11)} ${user.email} / ${user.username}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
