// Synthetic development fixtures. Each row lists acceptable positive labels
// and selected decisions that a reviewer should still raise.
export const cases: [string, string[], string[]][] = [
  [
    "Build a modern website quickly. It needs a contact page and should work on mobile. I will send the logo.",
    [
      "Website",
      "Contact page",
      "Mobile-compatible layout",
      "I will send the logo",
    ],
    [
      "Page list",
      "Contact page behaviour",
      "Copy and images",
      "Acceptance criteria",
    ],
  ],
  [
    "A simple Android app for students. Include login and push notifications.",
    ["Android app", "Login", "Push notifications"],
    ["Delivery date", "Budget", "Acceptance criteria"],
  ],
  [
    "Design a logo and a brand guide. We will provide the name.",
    ["Logo", "Brand guide", "We will provide the name"],
    ["File formats", "Design rounds", "Delivery date"],
  ],
  [
    "We need an online store. It has to be responsive.",
    ["Online store", "Responsive"],
    ["Checkout flow", "Copy and images", "Page list"],
  ],
  [
    "Build a dashboard for staff. Budget is ₹45,000.",
    ["Dashboard", "₹45,000"],
    ["Platforms", "Essential workflows", "Delivery date"],
  ],
  [
    "A five-page website in WordPress by 12 June 2027.",
    ["five pages", "Website", "WordPress", "by 12 June 2027"],
    ["Page names", "Copy and images", "Acceptance criteria"],
  ],
  [
    "Please design a flyer. Send PDF and PNG.",
    ["Flyer", "PDF", "PNG"],
    ["Design rounds", "Delivery date", "Budget"],
  ],
  [
    "I need a portal with no login. Please include an admin panel.",
    ["Portal", "Admin panel"],
    ["Platforms", "Delivery date", "Acceptance criteria"],
  ],
  [
    "We need a chatbot. Maybe add analytics later.",
    ["Chatbot"],
    ["Delivery date", "Budget", "Acceptance criteria"],
  ],
  [
    "Build a site with a booking form. We will send copy and images.",
    ["Site", "Booking form", "We will send copy and images"],
    ["Page list", "Design direction", "Acceptance criteria"],
  ],
  [
    "A mobile app with dark mode. Include maps. No payments.",
    ["Mobile app", "Dark mode", "Maps"],
    ["Platforms", "Delivery date", "Budget"],
  ],
  [
    "Build a website. Deliver by 1 July 2027. Deliver by 8 July 2027.",
    ["Website"],
    ["Page list", "Acceptance criteria", "Copy and images"],
  ],
  [
    "Please make an e-commerce site with checkout. We use Stripe.",
    ["E-commerce site", "Checkout"],
    ["Page list", "Copy and images", "Delivery date"],
  ],
  [
    "I need two concepts for a poster. Budget about $400.",
    ["two concepts", "Poster"],
    ["File formats", "Delivery date", "Acceptance criteria"],
  ],
  [
    "We would like a pitch deck with 12 slides. I will send the text.",
    ["Pitch deck", "12 slides", "I will send the text"],
    ["Delivery date", "Acceptance criteria", "Budget"],
  ],
  [
    "Build a portfolio website. We already have a logo.",
    ["Portfolio website", "We already have a logo"],
    ["Copy and images", "Page list", "Delivery date"],
  ],
  [
    "Create a logo in SVG. No website.",
    ["Logo", "SVG"],
    ["Design rounds", "Delivery date", "Acceptance criteria"],
  ],
  [
    "We need a responsive website. Three pages. Actually five pages.",
    ["Responsive website"],
    ["Acceptance criteria", "Copy and images", "Delivery date"],
  ],
  [
    "A fitness app with workout tracking and weekly reports. Deadline ASAP.",
    ["Fitness app", "Workout tracking", "Weekly reports"],
    ["Platforms", "Acceptance criteria", "Budget"],
  ],
  [
    "A web app with user accounts. Do not build a payment gateway.",
    ["Web app", "User accounts"],
    ["Essential workflows", "Delivery date", "Acceptance criteria"],
  ],
  [
    "Build a booking app. Customers can reschedule visits.",
    ["Booking app", "Customers can reschedule visits"],
    ["Platforms", "Acceptance criteria", "Delivery date"],
  ],
  [
    "We need a website without a shopping cart. No checkout.",
    ["Website"],
    ["Page list", "Copy and images", "Delivery date"],
  ],
  [
    "Our current site has a gallery. Need a landing page by 31 February 2027.",
    ["Landing page"],
    ["Acceptance criteria", "Copy and images", "Budget"],
  ],
  [
    "Build a landing page. We’ll send photos. The director will approve the design.",
    [
      "Landing page",
      "We’ll send photos",
      "The director will approve the design",
    ],
    ["Website copy", "Delivery date", "Budget"],
  ],
];
