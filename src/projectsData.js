export const PROJECTS_DATA = [
  {
    id: 'ohm',
    title: 'OHM',
    roles: [">Brand Identity", ">Art Direction", ">Motion & Posters"],
    theme: { infil: '#00FFFF', infilAlt: '#0055FF', breach: '#00AAFF' }, // Neon Blue
    description: "OHM is an electronic music and digital arts nonprofit in Albany, New York. I co-founded it and run the brand, which covers everything from the first moodboards to the posters, videos and shirts for our events.\n\nThe logo is a custom wordmark with a big rounded \"A\" for Albany and a multicolored orb sitting in the gap under it. It's heavy and a little brutalist, but the corners are soft, because the scene takes its music seriously and is still open to everyone.\n\n<a href=\"https://ohm518.com/\" target=\"_blank\" rel=\"noopener noreferrer\" class=\"underline hover:opacity-75 transition-opacity\">OHM518.COM</a> | <a href=\"https://www.instagram.com/ohm_518/\" target=\"_blank\" rel=\"noopener noreferrer\" class=\"underline hover:opacity-75 transition-opacity\">INSTAGRAM</a>",

    logo: '/ohm/ohm-logo.png',
    cover: '/covers/ohm.webp',
    summary: "Brand identity, event campaigns and a venue launch for Albany's electronic music nonprofit.",

    facts: {
      role: 'Co-founder & Art Director',
      year: '2025 to present',
      deliverables: 'Brand identity, event key art and flyers, social campaigns, motion graphics, merch, print brochure, venue spatial design',
      results: [
        '65,000+ reach and 2,000+ interactions on a brand new Instagram account',
        'Launched a 120-person community arts venue in Troy, NY',
        'Ran a documentary screening series at Alias Coffee',
      ],
    },

    // Gallery entries are either a path or { src, caption }.
    hero: '/ohm/ohm image 1.webp',
    // Grouped gallery: ratio is width / height, so each row lines up at one height.
    sections: [
      { title: 'Identity', items: [
        { src: '/ohm/ohm image 2.webp', ratio: 1.777, caption: 'Glass logo, Empire State Plaza, Albany' },
        { src: '/ohm/ohm animated 2.mp4', sound: true, ratio: 1.778, caption: 'Animated logo reel' },
      ] },
      { items: [
        { src: '/ohm/ohm-logo.png', ratio: 1, caption: 'Primary logo' },
        { src: '/ohm/ohm image 3.webp', ratio: 0.773, caption: 'Launch fundraiser flyer' },
        { src: '/ohm/ohm animated.mp4', sound: true, ratio: 1.778, caption: 'Sound system animation' },
      ] },
      { title: 'The [OHM]pening', note: 'Venue opening, Troy NY, October 17, 2026', items: [
        { src: '/ohm/venue opening flyer.webp', ratio: 0.8, caption: 'Flyer' },
        { src: '/ohm/venue opening promo.mp4', sound: true, ratio: 0.5625, caption: 'Promo video' },
        { src: '/ohm/venue opening teaser.mp4', sound: true, ratio: 0.5625, caption: 'Teaser video' },
      ] },
      { title: 'Sobolik', note: 'Event #007 at Mt. Ida, Troy NY, with DRC and Raido', items: [
        { src: '/ohm/sobolik flyer.webp', ratio: 0.773, caption: 'Flyer' },
        { src: '/ohm/sobolik flyer green.webp', ratio: 0.773, caption: 'Second colorway' },
        { src: '/ohm/sobolik animated flyer.mp4', sound: true, ratio: 0.772, caption: 'Animated flyer' },
        { src: '/ohm/sobolik shirt.webp', ratio: 1, caption: 'T-shirt' },
      ] },
      { title: 'Earth to OHM', note: 'Community cleanup and music, Tricentennial Park, Albany', items: [
        { src: '/ohm/ohm animated 3.mp4', sound: true, ratio: 0.774, caption: 'Animated flyer' },
        { src: '/ohm/ohm image 5.webp', ratio: 1, caption: 'T-shirt' },
        { src: '/ohm/earth to ohm key art.webp', ratio: 1.5, caption: 'Key art' },
      ] },
      { title: 'Documentary screenings', note: 'Film nights at Alias Coffee, Albany, 2026', items: [
        { src: '/ohm/sisters with transistors screening.webp', ratio: 0.773, caption: 'Sisters with Transistors' },
        { src: '/ohm/drum and bass screening.webp', ratio: 0.773, caption: 'Drum & Bass: The Movement' },
        { src: '/ohm/bassweight screening.webp', ratio: 0.773, caption: 'Bassweight' },
      ] },
    ],
  },
  {
    id: 'tiki',
    title: 'tiki',
    roles: [">Logo & Brand Identity", ">UI Design", ">Art Direction"],
    theme: { infil: '#B026FF', infilAlt: '#5E00C9', breach: '#D042FF' }, // Purple
    description: "tiki sells tickets for concerts, festivals and nightlife in Panama, Costa Rica and Honduras. I came in through Nucleo, after another studio's take on the brand hadn't worked out.\n\nI took Barlow Black and redrew it into something chunkier and more playful, with a gradient bar that can run through the letters. The colors are bright and tropical, with Lulo Clean for headlines and Questrial for everything else. I also art directed the app and web screens.\n\nTwo years later they're still using it, and the logos are up for download on their brand page.\n\n<a href=\"https://tikitickets.com/\" target=\"_blank\" rel=\"noopener noreferrer\" class=\"underline hover:opacity-75 transition-opacity\">TIKITICKETS.COM</a>",
    logo: '/tiki/tiki-logo.png',
    cover: '/covers/tiki.webp',
    summary: 'Brand system for a ticketing platform live in Panama, Costa Rica and Honduras.',
    facts: {
      role: 'Brand & UI Designer (with Nucleo)',
      year: '2024',
      deliverables: 'Logo redesign, color palette, typography, app and web art direction',
      results: [
        'Live in Panama, Costa Rica and Honduras',
        "Brand system in official use on tiki's brand resources page",
      ],
    },
    hero: '/tiki/tiki image 1.webp',
    heroRatio: 1.25,
    sections: [
      { title: "Logo and brand", items: [
        { src: '/tiki/tiki image 2.webp', ratio: 1.778, caption: "Logo versions" },
        { src: '/tiki/tiki image 8.webp', ratio: 1.778, caption: "Logo shading studies" },
      ] },
      { items: [
        { src: '/tiki/tiki image 3.webp', ratio: 0.75, caption: "Gradient logo" },
        { src: '/tiki/tiki image 4.webp', ratio: 1.0, caption: "Color palette" },
        { src: '/tiki/tiki image 6.webp', ratio: 1.0, caption: "Brand artwork" },
      ] },
      { title: "Web design", items: [
        { src: '/tiki/tiki image 5.webp', ratio: 1.778, caption: "Home screen" },
        { src: '/tiki/tiki image 7.webp', ratio: 1.0, caption: "Events screen" },
      ] },
      { title: "In use today", note: "tikitickets.com in 2026. These pages were designed by others using the brand.", items: [
        { src: '/tiki/tiki live home.webp', ratio: 1.6, caption: "Home page" },
        { src: '/tiki/tiki live brand.webp', ratio: 1.6, caption: "Brand resources page" },
        { src: '/tiki/tiki live mobile.webp', ratio: 0.462, caption: "Mobile" },
      ] },
    ],
  },
  {
    id: 'the-publica',
    title: 'The Publica',
    roles: [">Brand Identity", ">Web Design", ">Art Direction"],
    theme: { infil: '#FF3333', infilAlt: '#AA0000', breach: '#FF0000' }, // Red
    description: "The Publica was a news site, and I led design there from day one until it closed. I created the brand, designed the website and kept art directing it the whole time it was running.\n\nThe logo pairs a griffin with the name in a modified Gloucester MT Extra Condensed, which is also the headline font. Subheads are in EB Garamond, and the body text is Alte Haas Grotesk so long articles stay easy to read. The colors run from red to tan, with off-white and near-black.",

    logo: '/the publica/the publica logo.png',

    facts: {
      role: 'Head of Design & Branding',
      year: '2023 to 2024',
      deliverables: 'Brand identity, typography system, website UI, art direction',
      results: [
        "Led design and branding for the platform's entire lifespan, including several viral stories",
        'Managed a small design team',
      ],
    },

    hero: '/the publica/the publica image 1.webp',
    heroPosition: 'bottom',
    heroRatio: 1.25,
    sections: [
      { title: "Brand identity", items: [
        { src: '/the publica/the publica image 2.webp', ratio: 1.778, caption: "Logo, vertical and horizontal" },
        { src: '/the publica/the publica image 3.webp', ratio: 1.0, caption: "Color palette" },
      ] },
      { items: [
        { src: '/the publica/the publica image 7.webp', ratio: 1.778, caption: "Headline styles" },
        { src: '/the publica/the publica image 8.webp', ratio: 1.778, caption: "Highlights and lines" },
      ] },
      { title: "Website and merch", items: [
        { src: '/the publica/the publica image 4.webp', ratio: 0.75, caption: "Home page" },
        { src: '/the publica/the publica image 6.webp', ratio: 1.0, caption: "Section page" },
        { src: '/the publica/the publica image 5.webp', ratio: 1.0, caption: "Shirt, hat and business card" },
      ] },
    ],
  },
  {
    id: 'performance-by-people',
    title: 'Performance by People',
    roles: [">Logo Design", ">Brand Identity"],
    theme: { infil: '#88CCFF', infilAlt: '#0077CC', breach: '#44AAFF' }, // Light Blue
    description: "Performance by People helps companies get the best out of their people. I was there from the start and designed the identity, with an icon that can sit beside the name or above it.\n\nThe colors are deep blue, burgundy and olive, with some softer shades to balance them out. Headlines are in Perpetua Bold and everything else is in Yu Gothic UI.",

    logo: '/pbyp/pbyp-logo.png',
    facts: {
      role: 'Brand Designer',
      year: '2024',
      deliverables: 'Logo system, color palette, typography, look and feel',
    },
    hero: '/pbyp/pbyp image 1.webp',
    heroRatio: 1.25,
    sections: [
      { title: "Brand identity", items: [
        { src: '/pbyp/pbyp image 7.webp', ratio: 1.778, caption: "Logo versions" },
        { src: '/pbyp/pbyp image 5.webp', ratio: 1.778, caption: "Typography" },
      ] },
      { items: [
        { src: '/pbyp/pbyp image 3.webp', ratio: 1.778, caption: "Color palette" },
        { src: '/pbyp/pbyp image 9.webp', ratio: 1.778, caption: "Gradients" },
      ] },
      { title: "In use", items: [
        { src: '/pbyp/pbyp image 2.webp', ratio: 1.778, caption: "Welcome page" },
        { src: '/pbyp/pbyp video.mp4', sound: true, ratio: 0.562, caption: "Video post" },
      ] },
      { items: [
        { src: '/pbyp/pbyp image 4.webp', ratio: 1.0 },
        { src: '/pbyp/pbyp image 6.webp', ratio: 1.0 },
        { src: '/pbyp/pbyp image 8.webp', ratio: 1.0 },
      ] },
    ],
  },
  {
    id: 'night-owl',
    title: 'The Night Owl',
    roles: ['>Poster Design', '>Menu Design', '>Email Design'],
    theme: { infil: '#FF7A4D', infilAlt: '#F2B04A', breach: '#FF5A36' }, // Coupe orange
    description: "The Night Owl is a bar in Saratoga Springs, NY. In 2026 I did the poster for their summer DJ lineup and two seasons of cocktail menus.\n\nFor the summer menu I designed a drawing for each of the eleven drinks, with the full bar list on the back. The fall and winter one is a small card with an owl perched on a coupe glass.\n\nThe same owner runs The Grotto, a tiki lounge in town. I made their January newsletter into a treasure map, so you follow the trail from one event to the next.",
    cover: '/covers/night-owl.webp',
    mark: '/covers/night-owl-mark.webp', // the bar's own logo, not my work: labels the carousel and index cards only
    summary: 'Poster, cocktail menus and a newsletter for two bars in Saratoga Springs, NY.',
    facts: {
      role: 'Graphic Designer',
      year: '2026',
      deliverables: 'Summer lineup poster, summer and fall/winter cocktail menus, HTML email newsletter',
    },
    hero: '/covers/night-owl.webp',
    sections: [
      { title: "Menus and poster", items: [
        { src: '/night-owl/winter-menu-cover.webp', ratio: 0.714, caption: "Fall and winter menu, cover" },
        { src: '/night-owl/winter-menu-drinks.webp', ratio: 0.714, caption: "Fall and winter menu, drinks" },
        { src: '/night-owl/summer-menu-front.webp', ratio: 1.545, caption: "Summer menu, front" },
      ] },
      { items: [
        { src: '/night-owl/summer-menu-back.webp', ratio: 1.545, caption: "Summer menu, back" },
        { src: '/night-owl/summer-headliners.webp', ratio: 0.773, caption: "Summer headliners poster" },
      ] },
      { title: "The Grotto", note: "January newsletter for the tiki lounge", items: [
        { src: '/night-owl/grotto-newsletter-1.webp', ratio: 0.379, caption: "Header and New Year's Eve" },
        { src: '/night-owl/grotto-newsletter-2.webp', ratio: 0.405, caption: "Map of January events" },
      ] },
    ],
  },
  {
    id: 'nucleo',
    title: 'Nucleo',
    roles: [">Brand Identity", ">Art Direction", ">Social Media"],
    theme: { infil: '#E0E0E0', infilAlt: '#777777', breach: '#FFFFFF' }, // White
    description: "Nucleo is a design and video studio in Panama, and I helped create its identity from scratch. The logo is a circle over the name with a line between them.\n\nThe brand is mostly black and warm white, set in Montserrat, and the accent color changes with whichever client project is on show. I also art directed the website images, the email signatures, and the posts for LinkedIn and Instagram.",

    logo: '/nucleo/nucleo logo.png',
    facts: {
      role: 'Brand Designer & Art Director',
      year: '2024',
      deliverables: 'Logo, color palette, typography, website imagery, social and email assets',
    },
    hero: '/nucleo/nucleo image 2.webp',
    heroRatio: 1.25,
    sections: [
      { title: "Brand identity", items: [
        { src: '/nucleo/nucleo image 1.webp', ratio: 1.0, caption: "Logo versions" },
        { src: '/nucleo/nucleo image 4.webp', ratio: 1.778, caption: "Color palette" },
        { src: '/nucleo/nucleo image 2.webp', ratio: 0.587, caption: "Street sign" },
        { src: '/nucleo/nucleo image 3.webp', ratio: 0.587, caption: "Logo on glass" },
      ] },
      { items: [
        { src: '/nucleo/nucleo image 6.webp', ratio: 1.5, caption: "Notebooks" },
        { src: '/nucleo/nucleo image 8.webp', ratio: 1.5, caption: "Notebook, inside page" },
      ] },
      { title: "Social media", items: [
        { src: '/nucleo/nucleo image 7.webp', ratio: 1.0 },
        { src: '/nucleo/nucleo image 9.webp', ratio: 1.0 },
        { src: '/nucleo/nucleo image 5.webp', ratio: 0.772 },
      ] },
    ],
  },
  {
    id: 'cafe-olympia',
    title: 'Café Olympia',
    roles: ['>Spatial Design', '>Furniture', '>Photography', '>Graphics / Music'],
    theme: { infil: '#0088FF', infilAlt: '#0033AA', breach: '#00BBFF' }, // Blue
    description: "I worked on Café Olympia with Elastica when it was a brand new café. I designed the benches, stools and tables, all light, simple and inspired by vintage Italian furniture, and planned the layout so inside and outside feel like one space.\n\nI also shot the menu photos, made social media posts and wrote the music for the promo videos.",

    logo: '/olympia/olympia-logo.png',
    facts: {
      role: 'Multidisciplinary Designer (with Elastica)',
      year: '2018 to 2021',
      deliverables: 'Furniture, spatial layout, menu photography, social content, promo soundtracks',
    },
    hero: '/olympia/ob image 2 1.webp',
    sections: [
      { title: "Furniture and space", items: [
        { src: '/olympia/olympia 11.webp', ratio: 1.778, caption: "Bench on the terrace" },
        { src: '/olympia/olympia 9.webp', ratio: 1.778, caption: "Furniture set" },
        { src: '/olympia/olympia 10.webp', ratio: 0.75, caption: "Furniture drawings" },
      ] },
      { title: "Photography", items: [
        { src: '/olympia/ob image 2 2.webp', ratio: 1.493 },
        { src: '/olympia/olympia 12.webp', ratio: 1.0 },
        { src: '/olympia/olympia 0.webp', ratio: 1.5 },
      ] },
      { title: "Promo videos", note: "The first four have sound when you open them.", items: [
        { src: '/olympia/olympia 13.mp4', sound: true, ratio: 1.0 },
        { src: '/olympia/olympia 14.mp4', sound: true, ratio: 1.0 },
        { src: '/olympia/olympia 15.mp4', sound: true, ratio: 1.0 },
        { src: '/olympia/olympia 2.mp4', sound: true, ratio: 1.0 },
        { src: '/olympia/olympia 4.mp4', ratio: 1.0 },
      ] },
      { items: [
        { src: '/olympia/olympia 5.mp4', ratio: 1.0 },
        { src: '/olympia/olympia 7.mp4', ratio: 1.0 },
        { src: '/olympia/olympia 6.mp4', ratio: 1.0 },
        { src: '/olympia/olympia 3.mp4', ratio: 1.0 },
        { src: '/olympia/olympia 1.mp4', ratio: 1.0 },
      ] },
    ],
  },
  {
    id: 'marriott',
    title: 'Marriott',
    roles: ['>Signage', '>Furniture'],
    theme: { infil: '#FF4444', infilAlt: '#BB0000', breach: '#FF2222' }, // Red
    description: "I designed the signs and some of the furniture for the Marriott Vacation Club in Hermosa, Costa Rica. The signs are local, sustainably sourced wood with white matte lettering and geometric patterns, partly machine-cut and partly worked by hand.\n\nThey cover the exterior, the hallways and the room numbers, so I kept them simple and quick to read. The benches and tables are light but sturdy, and borrow from local design.",

    logo: '/Marriott/marriott-logo.png',
    facts: {
      role: 'Signage & Furniture Designer (with Elastica)',
      year: '2020',
      deliverables: 'Interior and exterior wayfinding signage in sustainably sourced wood, benches, tables',
    },
    hero: '/Marriott/marriott image 1.webp',
    heroRatio: 1.35,
    heroBackground: '#faf8f4',
    sections: [
      { title: "Wayfinding signs", items: [
        { src: '/Marriott/marriott image 6.webp', ratio: 1.778, caption: "Exterior signs" },
        { src: '/Marriott/marriott image 5.webp', ratio: 1.778, caption: "Interior signs" },
      ] },
      { items: [
        { src: '/Marriott/marriott image 7.webp', ratio: 1.778, caption: "Room numbers" },
        { src: '/Marriott/marriott image 4.webp', ratio: 1.0, caption: "Sign layouts" },
      ] },
      { title: "Materials and furniture", items: [
        { src: '/Marriott/marriott image 2.webp', ratio: 0.75, caption: "Wood patterns" },
        { src: '/Marriott/marriott image 3.webp', ratio: 1.0, caption: "Front desk" },
      ] },
    ],
  },
  {
    id: 'kinkara',
    title: 'Kinkara',
    roles: ['>Signage', '>Furniture', '>Project Management', '>Graphics / Photography'],
    theme: { infil: '#9933FF', infilAlt: '#440099', breach: '#CC66FF' }, // Purple
    description: "I lived at Kinkara, a glamping site, for four months while I designed its signs. I worked on them with the local woodshop: entrance markers, trail signs, and small markers for the hidden spots, all CNC-carved from sustainably sourced wood.\n\nI also managed the fabrication, made the social media graphics and shot the photos.",
    logo: '/Kinkara/kinkara-logo.png',
    facts: {
      role: 'Signage Designer & Project Manager',
      year: '2024',
      deliverables: 'CNC-carved wayfinding signage, fabrication management with the woodshop, social graphics, photography',
      results: ['Four months on-site'],
    },
    hero: '/Kinkara/kinkara 2.webp',
    sections: [
      { title: "Signage", note: "CNC-carved wood signs, made with the local woodshop", items: [
        { src: '/Kinkara/kinkara 3.webp', ratio: 0.562, caption: "Cielo Nocturno marker" },
        { src: '/Kinkara/kinkara 4.webp', ratio: 1.778, caption: "Signage guide, entrance markers" },
      ] },
      { items: [
        { src: '/Kinkara/kinkara 6.webp', ratio: 1.778, caption: "Signage guide, main gate" },
        { src: '/Kinkara/kinkara 11.webp', ratio: 1.493, caption: "Wood on site" },
      ] },
      { title: "Social media graphics", items: [
        { src: '/Kinkara/kinkara 8.webp', ratio: 1.5 },
        { src: '/Kinkara/kinkara 9.webp', ratio: 1.497 },
      ] },
      { title: "Photography", items: [
        { src: '/Kinkara/kinkara 1.webp', ratio: 1.495 },
        { src: '/Kinkara/kinkara 5.webp', ratio: 1.493 },
      ] },
      { items: [
        { src: '/Kinkara/kinkara 10.webp', ratio: 1.493 },
        { src: '/Kinkara/kinkara 7.webp', ratio: 0.669 },
      ] },
    ],
  },
  {
    id: 'other-brands',
    title: 'Misc. Work',
    roles: ['>More Branding', '>More Signage', '>More Design', '>More Photos'],
    theme: { infil: '#42ea96', infilAlt: '#008844', breach: '#00FF66' }, // Green
    description: `Work from other projects over the years, including signage for Solaris in Santa Ana, Costa Rica, and social media posts for Honda Costa Rica.`,
    logo: '/other brands/ob-logo.png',
    hero: '/other brands/ob image 13.webp',
    sections: [
      { title: "Signage", note: "Installed at Solaris, Santa Ana, Costa Rica", items: [
        { src: '/other brands/ob image 14.webp', ratio: 0.669, caption: "Path sign" },
        { src: '/other brands/ob image 17.webp', ratio: 0.667, caption: "True North sign" },
        { src: '/other brands/ob image 47.webp', ratio: 0.75, caption: "Elevator signs" },
      ] },
      { title: "Posters and artwork", items: [
        { src: '/other brands/ob image 10.webp', ratio: 1.0 },
        { src: '/other brands/ob image 18.webp', ratio: 0.8 },
        { src: '/other brands/ob image 12.webp', ratio: 0.8 },
        { src: '/other brands/ob image 20.webp', ratio: 0.8 },
      ] },
      { items: [
        { src: '/other brands/ob image 41.webp', ratio: 0.8 },
        { src: '/other brands/ob image 46.webp', ratio: 1.0 },
        { src: '/other brands/ob image 44.webp', ratio: 0.8 },
        { src: '/other brands/ob image 8.webp', ratio: 0.562 },
        { src: '/other brands/ob image 11.webp', ratio: 1.0 },
      ] },
      { title: "Branding and illustration", items: [
        { src: '/other brands/ob image 30.webp', ratio: 1.5, caption: "Orbicor, stationery" },
        { src: '/other brands/ob image 21.webp', ratio: 1.499, caption: "Orbicor, Unnopulse packaging" },
        { src: '/other brands/ob image 33.webp', ratio: 1.0, caption: "Tam, logo" },
      ] },
      { items: [
        { src: '/other brands/ob image 38.webp', ratio: 1.239, caption: "WOD 82, logo system" },
        { src: '/other brands/ob image 37.webp', ratio: 1.0, caption: "Matas, wordmark" },
        { src: '/other brands/ob image 26.webp', ratio: 1.777, caption: "Hype Esports, logo" },
      ] },
      { items: [
        { src: '/other brands/ob image 29.webp', ratio: 1.778, caption: "Coin characters" },
        { src: '/other brands/ob image 19.webp', ratio: 1.0, caption: "Piggy bank illustration" },
      ] },
      { title: "Social media", items: [
        { src: '/other brands/ob image 27.webp', ratio: 1.0, caption: "Honda Costa Rica" },
        { src: '/other brands/ob image 31.webp', ratio: 1.0, caption: "Honda Costa Rica, guess the model" },
        { src: '/other brands/ob image 22.webp', ratio: 1.0, caption: "Yogahealer" },
        { src: '/other brands/ob image 24.webp', ratio: 1.0, caption: "Yogahealer" },
      ] },
      { title: "Sav Says", items: [
        { src: '/sav/sav image 1.webp', ratio: 1.0, caption: "Wordmark" },
        { src: '/sav/sav image 5.webp', ratio: 1.0, caption: "Merch" },
        { src: '/sav/sav image 8.webp', ratio: 1.778, caption: "Pattern" },
      ] },
      { title: "Photography", items: [
        { src: '/other brands/ob image 4.webp', ratio: 1.495 },
        { src: '/other brands/ob image 5.webp', ratio: 1.495 },
        { src: '/other brands/ob image 6.webp', ratio: 1.495 },
      ] },
    ],
  }
];