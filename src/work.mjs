// All work lives here. Adding a piece is adding an entry; every count in the UI is
// computed from this file at build time. Media sizes come from scripts/media.mjs
// (src/media-manifest.json), so only the asset id and extension are needed here.
//
// Vocabulary (see the v3 handoff doc):
//   asset    = one image or video. `projectId` links it to a project.
//   project  = ordered list of asset ids + copy. Its `cover` is one of its assets.
//   single   = an asset that is not inside any project's `assets` list. It may still
//              carry a `projectId`, which the lightbox shows as "From <project> ↗".
//
// Disciplines: brand, product, campaign, motion, web.

export const DISCIPLINES = ['brand', 'product', 'campaign', 'motion', 'web'];

const img = (id, ext = 'jpg', o = {}) => ({ type: 'image', id, src: `/assets/img/${id}.${ext}`, ...o });
const vid = (id, o = {}) => ({ type: 'video', id, src: `/assets/video/${id}.mp4`, ...o });
// A piece whose file Josh still has to supply. Renders as a labelled placeholder tile.
const todo = (id, label) => ({ type: 'placeholder', id, label });

// Backing colour for the few PNGs with real transparency (shown behind them in tiles and the lightbox).
const GOTCHA = '#e3e8e8', DARK = '#1e1e1e';

// Case study layout (this branch): the rows of the old project pages, copied from the v1
// data so each page lays out as on nooneswatching.me. Sizes are the v1 design sizes
// (1047 wide, pairs 519) and only set ratios. A project without `layout` is laid out by
// rule (main.js); pieces a layout leaves out follow its rows, by rule.
//   F(item, w, h, crop)  full row; a plain piece keeps its own ratio unless crop is true, then
//                        it is cropped to w/h   R(a, b, w, h)  two cells (b may be omitted: one half cell)
//   P(bg, w, h, kids, gap)  a coloured panel with centred kids   K(id, w, h, radius)
const K = (id, w, h, br = 0) => ({ id, w, h, br });
const P = (bg, w, h, kids, gap = 0) => ({ panel: { bg, w, h, kids, gap } });
const cell = (x) => (typeof x === 'string' ? { id: x } : x);
const F = (item, w = 1047, h = 589, crop = false) => ({ cells: [cell(item)], w, h, ...(crop ? { crop: true } : {}) });
const R = (a, b, w = 519, h = 520) => ({ cells: [a, b].filter(Boolean).map(cell), w, h });
const GREY = 'rgb(188, 187, 187)', TEAL = 'rgb(62, 81, 81)', DJ = 'rgb(240, 240, 240)';

// ---- projects (order here = order on the canvas under the Projects filter) ------
// Each asset: [media, title, caption?, { disciplines?, client?, year? }?]
export const projects = [
  {
    id: 'frameio-v4-launch', slug: 'frameio-v4-launch',
    title: 'Frame.io V4 Launch', client: 'Frame.io', year: 2024,
    role: 'Creative Direction + Motion', agency: 'Brand Studio',
    disciplines: ['campaign', 'motion'],
    description: "Frame.io's Version 4 launch was a milestone for both product and brand. As the app was rebuilt from the ground up, we created a bespoke visual language for the campaign, carrying it from the beta through the general audience launch. It centers on light, one of the brand's guiding principles, used to illuminate the core features of the redesigned app.",
    assets: [
      [vid('TRtOmT0pv2uSgeIkGT8DtwLgg'), 'Launch film', 'Campaign film'],
      [img('XBj04ZZJLKpNAn7zKkOj6qMdJ7c', 'png'), 'Introducing Version 4', 'Keyframe'],
      [img('sazRSQbqOAyaaJwc5pMlaKB3lM'), 'Horizon', 'Keyframe'],
      [img('6pVYHb0zS3iUAjlFo17AIA7ZVQ'), 'Blue arc', 'Keyframe'],
      [img('L8VBpluwqGIBPvSgmzbVPHf2dw', 'png'), 'Campaign system', 'Posters and web'],
      [vid('Tb5t9phKUgNCJF0wrpjnnM37QM'), 'Introducing Frame.io V4', 'Hero animation'],
      [img('WTRUmoXUsVHk8ohzVUuuYeujkc'), 'Transform the way you work', 'Paid social'],
      [vid('N17RmpBsmkXpKM5Fyo19h14nxfw'), 'We asked', 'Campaign film cut'],
      [vid('qFAIiJLKPaizm4Sfqt6i31ZIoQ'), 'Edge light', 'Motion study'],
      [img('BXnRh1hjjnrgViBLZBWkL6I24'), 'Review in context', 'Keyframe'],
      [img('NrgZyZG6NLIHqHlORxSRzR3YMk'), 'DRYP Ant', 'Keyframe'],
      [vid('v4-ga-nexus-1'), 'Launch film', 'General availability'],
      [img('v4-ga-nexus-2'), 'Key visual', 'General availability'],
      [vid('v4-ga-nexus-3'), 'Social cut', 'General availability'],
      [img('v4-ga-nexus-4'), 'Key visual', 'General availability'],
      [todo('v4-ga-icons', 'Feature icons'), 'Feature icons', 'Placeholder'],
      [vid('v4-ga-nexus-5'), 'Social cut', 'General availability'],
    ],
    cover: 'NrgZyZG6NLIHqHlORxSRzR3YMk',
    layout: [   // v1 paired 'Transform the way you work' with Emission, now a single; the GA pieces were not on the v1 page
      F('TRtOmT0pv2uSgeIkGT8DtwLgg'), F('XBj04ZZJLKpNAn7zKkOj6qMdJ7c'),
      R('sazRSQbqOAyaaJwc5pMlaKB3lM', '6pVYHb0zS3iUAjlFo17AIA7ZVQ'),
      F('L8VBpluwqGIBPvSgmzbVPHf2dw'), F('Tb5t9phKUgNCJF0wrpjnnM37QM', 1047, 713),
      R('WTRUmoXUsVHk8ohzVUuuYeujkc'),
      F('N17RmpBsmkXpKM5Fyo19h14nxfw'), F('qFAIiJLKPaizm4Sfqt6i31ZIoQ'), F('BXnRh1hjjnrgViBLZBWkL6I24'), F('NrgZyZG6NLIHqHlORxSRzR3YMk'),
      R('v4-ga-nexus-1', 'v4-ga-nexus-2'),
      F('v4-ga-nexus-3', 1047, 716, true),
      R('v4-ga-nexus-4', 'v4-ga-icons'),
      F('v4-ga-nexus-5', 1047, 589, true),
    ],
  },
  {
    id: 'frameio-brand-refresh', slug: 'frameio-brand-refresh',
    title: 'Frame.io Brand Refresh', client: 'Frame.io', year: 2022,
    role: 'Design Lead', agency: 'Brand Studio',
    disciplines: ['brand'],
    description: "I co-led a complete refresh of Frame.io's brand foundations, from logo, color, and typography to a new set of guiding principles. I then built the system out into brand guidelines, a Figma brand library, and templates the whole company could use. The refresh was embraced by Frame.io's creative pro community and widely shared across social.",
    assets: [
      [img('yjQ517lBVN7Pxb7JfMxxQXYo'), 'Logo poster', 'Brand mark'],
      [img('49f2KAftqSCCVGB59I63C2Icm8Q'), 'Wallpapers', 'Brand gradients'],
      [todo('brand-refresh-guidelines', 'Brand guidelines'), 'Brand guidelines', 'Placeholder'],
      [todo('brand-refresh-type', 'Typography'), 'Typography', 'Placeholder'],
      [todo('brand-refresh-library', 'Figma brand library'), 'Figma brand library', 'Placeholder'],
      [todo('brand-refresh-social', 'Social templates'), 'Social templates', 'Placeholder'],
    ],
    cover: 'yjQ517lBVN7Pxb7JfMxxQXYo',
    layout: [
      F('yjQ517lBVN7Pxb7JfMxxQXYo', 1047, 785, true),
      F('49f2KAftqSCCVGB59I63C2Icm8Q'),
      R('brand-refresh-guidelines', 'brand-refresh-type'),
      R('brand-refresh-library', 'brand-refresh-social'),
    ],
  },
  {
    id: 'frameio-product-expression', slug: 'frameio-product-expression',
    title: 'Frame.io Product Expression', client: 'Frame.io', year: 2023,
    role: 'Design Lead', agency: 'Brand Studio',
    disciplines: ['product', 'brand'],
    description: "Bringing the refreshed brand into the product itself. Working with Frame.io's product design team, I designed artwork for moments inside the app, including customizable project header backgrounds and a full set of empty state illustrations, so the brand felt as present in the product as it did in marketing.",
    assets: [
      [todo('product-expression-headers', 'Project header backgrounds'), 'Project header backgrounds', 'Placeholder'],
      [todo('product-expression-empty', 'Empty states'), 'Empty state illustrations', 'Placeholder'],
      [todo('product-expression-app', 'In the app'), 'In the app', 'Placeholder'],
    ],
    cover: 'product-expression-headers',
    layout: [
      F('product-expression-headers'),
      R('product-expression-empty', 'product-expression-app'),
    ],
  },
  {
    id: 'frameio-content-supply-chain', slug: 'frameio-content-supply-chain',
    title: 'Frame.io Content Supply Chain', client: 'Frame.io', year: 2023,
    role: 'Design Lead', agency: 'Brand Studio',
    disciplines: ['motion'],
    description: "A concept film introducing Frame.io's vision for the content supply chain, the path creative work takes from brief to final delivery. I led the concept and developed the 3D visual language, styleframes, and storyboards, partnering with Modern Logic on production.",
    assets: [
      [vid('csc-film'), 'Concept film', 'Hero film'],
      [img('RyYDr22b993wvQDtrVSQ2ZUUwM'), 'Pipeline', 'Styleframe'],
      [todo('csc-styleframes', 'Styleframes'), 'Styleframes', 'Placeholder'],
      [todo('csc-storyboard', 'Storyboards'), 'Storyboards', 'Placeholder'],
    ],
    cover: 'RyYDr22b993wvQDtrVSQ2ZUUwM',
    layout: [
      F('csc-film'),
      R('RyYDr22b993wvQDtrVSQ2ZUUwM', 'csc-styleframes'),
      F('csc-storyboard'),
    ],
  },
  {
    id: 'adobe-com', slug: 'adobe-com',
    title: 'Adobe.com', client: 'Adobe', year: 2026,
    role: 'Design Lead + Lead Prototyper', agency: 'Adobe',
    disciplines: ['web', 'product'],
    description: "As design lead on the Adobe.com redesign, I focused on the homepage, global and local navigation, and the hub pages between them, building a system that routes every audience to the right place in as few steps as possible. I also led prototyping, designing in code from day one and onboarding our whole team to prototyping with Claude.",
    assets: [
      [vid('adobe-launch-film'), 'Launch film', 'Site launch'],
      [vid('adobe-homepage'), 'Homepage', 'Scroll capture'],
      [vid('adobe-global-nav'), 'Global navigation', 'Product menu'],
      [vid('adobe-mobile-hero'), 'Mobile hero', 'Interactive prototype'],
      [todo('adobe-tile-nav', 'Mobile tile nav'), 'Mobile tile navigation', 'Placeholder'],
      [todo('adobe-local-nav', 'Local nav'), 'Local navigation', 'Placeholder'],
      [todo('adobe-hubs', 'Hub scrolls'), 'Hub pages', 'Placeholder'],
      [vid('adobe-tuning-tool'), 'Scroll-animation tuning tool', 'Custom prototyping tool'],
    ],
    cover: 'adobe-homepage',
    layout: [
      F('adobe-launch-film'),
      R('adobe-homepage', 'adobe-global-nav', 519, 649),
      F('adobe-mobile-hero'),
      R('adobe-tile-nav', 'adobe-local-nav'),
      F('adobe-hubs'),
      F('adobe-tuning-tool'),
    ],
  },
  {
    id: 'muso', slug: 'muso',
    title: 'MUSO', client: 'Personal', year: 2024,
    role: 'Brand Identity', agency: 'Design study',
    disciplines: ['brand'],
    // TODO(Josh): draft description, please review
    description: "A brand identity study for MUSO, an outerwear label for people who find their solace in wild places. The mark folds a mountain ridge into an M, paired with a muted palette of slate and cool greys lifted by a sunset orange, and carried through campaign imagery, social and a mobile storefront.",
    assets: [
      [img('muso-campaign'), 'Campaign', 'Key visual'],
      [img('muso-wordmark'), 'Wordmark', 'Logo lockup'],
      [img('muso-mark'), 'Mark', 'Symbol'],
      [img('muso-construction'), 'Mark construction', 'Grid'],
      [img('muso-palette'), 'Color palette', 'Sunset, slate and cool greys'],
      [img('muso-poster'), 'Campaign poster', 'Gore-Tex shell'],
      [img('muso-social'), 'Social profile', 'Social'],
      [img('muso-mobile'), 'Mobile storefront', 'E-commerce'],
    ],
    cover: 'muso-campaign',
    layout: [
      R('muso-campaign', 'muso-wordmark'),
      R('muso-mark', 'muso-construction'),
      R('muso-palette', 'muso-poster'),
      R('muso-social', 'muso-mobile'),
    ],
  },
  {
    id: 'machine-learning-fairness', slug: 'machine-learning-fairness',
    title: 'Machine Learning Fairness', client: 'Think with Google', year: 2020,
    role: 'Design + Motion Lead', agency: 'Grow',
    disciplines: ['web'],
    description: "An interactive editorial website exploring the human impact of algorithmic bias. This innovative experience utilized real-time WebGL-generated ASCII art paired with hand-cut collages, creating a unique visual representation of how algorithms 'see' us through data. This juxtaposition of raw data and human stories highlighted the emotional impact of bias in machine learning datasets on real individuals.",
    assets: [
      [img('b6GtQsg2SqeYKb7YOWcOHW41FZA', 'png', { bg: '#1c1c1c' }), 'Machine Learning Fairness', 'Cover'],
      [vid('byNB8sgCT9mJhFDcdNRNdh94sRY'), 'How inclusive data builds stronger brands', 'Site walkthrough'],
      [vid('dR5ml4bBzjYRc4sqDP0K1Gg9Qnk'), 'ASCII portrait', 'Real-time WebGL'],
      [img('FZx0CcleAj9Kkt5sM6DIysyXhXM'), 'They think I am', 'Pull quote'],
      [img('nLfhIJnglytj5ioxSWV6PXQO2Co'), 'Collage stories', 'Mobile'],
      [img('tcvyzH0yzKOTzPLAaiOvc1osO8k', 'png', { bg: '#f4f0ed' }), 'Hand-cut collage', 'Art direction'],
      [vid('Mwhm7p9SplGS9dcUfmeQnPxlTIc'), 'Data portrait', 'Motion study'],
      [img('s9d87g3Fxn3jhEzVgADmNnUj9I'), 'When data mirrors societal bias', 'Editorial'],
      [img('1wzBEowK2y351jfw1XBWvuYZOCs', 'jpg'), 'Full article', 'Editorial'],
    ],
    cover: 'b6GtQsg2SqeYKb7YOWcOHW41FZA',
    layout: [
      F('b6GtQsg2SqeYKb7YOWcOHW41FZA'),
      F(P('rgb(187, 187, 187)', 1047, 708, [K('byNB8sgCT9mJhFDcdNRNdh94sRY', 785, 491, 8)]), 1047, 708),
      R('dR5ml4bBzjYRc4sqDP0K1Gg9Qnk', 'FZx0CcleAj9Kkt5sM6DIysyXhXM', 519, 481),
      F('nLfhIJnglytj5ioxSWV6PXQO2Co'),
      R(P('rgb(244, 240, 237)', 519, 481, [K('tcvyzH0yzKOTzPLAaiOvc1osO8k', 390, 260)]), P(GREY, 519, 481, [K('Mwhm7p9SplGS9dcUfmeQnPxlTIc', 312, 312, 4)]), 519, 481),
      F(P(GREY, 1047, 719, [K('s9d87g3Fxn3jhEzVgADmNnUj9I', 785, 559, 4)]), 1047, 719),
      F(P(GREY, 1047, 1694, [K('1wzBEowK2y351jfw1XBWvuYZOCs', 785, 1534, 4)]), 1047, 1694),
    ],
  },
  {
    id: 'boston-marathon', slug: 'boston-marathon',
    title: 'Boston Marathon', client: 'Adidas', year: 2018,
    role: 'Design + Motion Lead', agency: 'Grow',
    disciplines: ['campaign', 'brand'],
    description: "Presented with the challenge of amplifying adidas' brand presence as a marquee sponsor of the Boston Marathon, I developed a cohesive sub-brand identity with comprehensive motion guidelines. This visual system served as the campaign's centerpiece, seamlessly integrating with adidas' core marketing channels, social media, and out-of-home advertising.",
    assets: [
      [img('HXUtJXG9r4EqE3poKGIMq9PXDZM'), 'Create legends', 'Campaign'],
      [img('5fAhXXYXoZlH7DlJBS4TraRtQ', 'png'), 'Typeface', 'Identity'],
      [img('VWelqWsfH8GQ3n1fztxrAH0cML8', 'png'), 'Create', 'Poster'],
      [img('s1XxGpZchSNRIEv3SPckleKGuo', 'png'), 'Marks', 'Identity'],
      [img('9nse1KKe6hg6GvI2bADlZYFWYM', 'png'), 'Athletes', 'Campaign'],
      [img('QCuF1rq6joLFzu63KJD2Xsfp7aE', 'png', { bg: DARK }), 'Social', 'Campaign'],
      [img('XY2sfbIrWW9XyQNcGYGEyn771I', 'png'), 'Portrait', 'Campaign'],
      [img('Zsqs315Sr9sBc8tZLTySREDNk', 'png', { bg: DARK }), 'Motion guidelines', 'Identity'],
      [img('gis3lD3fzYhDxSGorr4u8FEeIc', 'png'), 'Runner', 'Campaign'],
      [img('csz7FRXI1Jbao5z3sAkJOrHzObU', 'png'), 'Out of home', 'Campaign'],
      [vid('8ysL2vRM6A4g4f36rIG6qLZOhcQ'), 'Stripes', 'Motion'],
      [vid('if7ldLCPXttjQGQISceaA4nQmU'), 'Logo animation', 'Motion'],
      [img('2CBFD51wnsdtfNIFIz9XVw3a2Q', 'png'), 'Race day', 'Social'],
      [vid('aBy56jXVxTLXjzV7SPRhq2seUE'), 'Split time', 'Motion'],
      [img('5t8WdwxLGCsHmegV1EaRkrXOdM'), 'Poster', 'Campaign'],
      [vid('TN8yXjiYSiLuGfIfpcJMR9Bxc'), 'Legends are created in Boston', 'Film'],
    ],
    cover: 'HXUtJXG9r4EqE3poKGIMq9PXDZM',
    layout: [
      F('HXUtJXG9r4EqE3poKGIMq9PXDZM', 1047, 659),
      F('5fAhXXYXoZlH7DlJBS4TraRtQ', 1047, 560),
      R('VWelqWsfH8GQ3n1fztxrAH0cML8', 's1XxGpZchSNRIEv3SPckleKGuo', 519, 560),
      F('9nse1KKe6hg6GvI2bADlZYFWYM', 1047, 558),
      F('QCuF1rq6joLFzu63KJD2Xsfp7aE', 1047, 560),
      R('XY2sfbIrWW9XyQNcGYGEyn771I', P(DARK, 519, 580, [K('Zsqs315Sr9sBc8tZLTySREDNk', 312, 234)]), 519, 580),
      F('gis3lD3fzYhDxSGorr4u8FEeIc', 1047, 558),
      F('csz7FRXI1Jbao5z3sAkJOrHzObU', 1047, 558),
      R(P(DARK, 519, 532, [K('8ysL2vRM6A4g4f36rIG6qLZOhcQ', 208, 208)]), P(DARK, 519, 532, [K('if7ldLCPXttjQGQISceaA4nQmU', 260, 130)]), 519, 532),
      F('2CBFD51wnsdtfNIFIz9XVw3a2Q', 1047, 558),
      R('aBy56jXVxTLXjzV7SPRhq2seUE', '5t8WdwxLGCsHmegV1EaRkrXOdM', 519, 519),
      F('TN8yXjiYSiLuGfIfpcJMR9Bxc'),
    ],
  },
  {
    id: 'pixel-5a', slug: 'pixel-5a',
    title: 'Pixel 5a Retail Demo', client: 'Google', year: 2021,
    role: 'Design + Art Direction', agency: 'Grow',
    disciplines: ['product'],
    description: "To enhance the in-store experience during COVID-19, I designed a comprehensive retail demo app for the Pixel 5a launch. This interactive app, featuring engaging video demonstrations and animations, guided users through the phone's key features. To complement the in-store experience, I also designed a companion digital app accessible through a QR code. This allowed for a personalized, touch-free exploration of the Pixel 5a's capabilities on users' own devices.",
    assets: [
      [img('9CNt9DQ4i4Cc6vkmigR97hcsI4'), 'In hand', 'Retail'],
      [img('stjt7xeZle66hhhfmCKMY2Yvas'), 'In store', 'Retail'],
      [vid('R8bKbeqS4Gbcj1iAHfzYuvpTVG0'), 'Make every moment shine', 'Demo app'],
      [img('PWdPrD5bkof5qglUcPQKn04aLB0', 'png'), 'Meet Pixel 5a', 'Demo app'],
      [vid('geafnGbJdioTZpjFl3cQRknBeQ'), 'Display', 'Demo app'],
      [img('rSiRwrCGIw9iXrtYuJqc5s3s'), 'Companion app', 'Mobile'],
      [vid('7YlvWHmEJFoLc0xbFZwjRyiN8'), 'Hello splashes', 'Feature film'],
      [vid('RZjUl6aNXwIgbHdTCZKOHCPnGAQ'), 'What matters most', 'Demo app'],
      [img('ZWBooUm6BybMhJiU2cHC3LOSA', 'png'), 'Camera', 'Demo app'],
      [vid('eZMZzc2lafj1zEoAO5Hwq7NvRJ8'), 'Security', 'Demo app'],
      [vid('bMK7ZY0zarGITQae6pNKcmcKk'), 'Pixel', 'Motion'],
    ],
    cover: '9CNt9DQ4i4Cc6vkmigR97hcsI4',
    layout: [   // v1 also had a store photo and a Lottie panel beside 'Pixel' that are not in this set
      F('9CNt9DQ4i4Cc6vkmigR97hcsI4'), F('stjt7xeZle66hhhfmCKMY2Yvas', 1047, 590),
      F(P(TEAL, 1047, 642, [K('R8bKbeqS4Gbcj1iAHfzYuvpTVG0', 235, 522, 20), K('PWdPrD5bkof5qglUcPQKn04aLB0', 235, 522, 20), K('geafnGbJdioTZpjFl3cQRknBeQ', 235, 522, 20)], 40), 1047, 642),
      R('rSiRwrCGIw9iXrtYuJqc5s3s', '7YlvWHmEJFoLc0xbFZwjRyiN8', 519, 511),
      F(P(TEAL, 1047, 642, [K('RZjUl6aNXwIgbHdTCZKOHCPnGAQ', 235, 522, 20), K('ZWBooUm6BybMhJiU2cHC3LOSA', 235, 522, 20), K('eZMZzc2lafj1zEoAO5Hwq7NvRJ8', 235, 522, 20)], 40), 1047, 642),
      R('bMK7ZY0zarGITQae6pNKcmcKk', null, 519, 511),
    ],
  },
  {
    id: 'gotcha', slug: 'gotcha',
    title: 'Gotcha.com', client: 'Gotcha', year: 2022,
    role: 'Web Design + Design System', agency: 'Freelance',
    disciplines: ['web'],
    description: "Revitalizing a cherished brand, I spearheaded the redesign of Gotcha's e-commerce website for their full-line relaunch. The user-centric approach prioritizes a seamless customer journey, with a focus on minimizing checkout friction to drive sales and rekindle brand loyalty.",
    assets: [
      [img('PnLCLGksDl0r9Ep9D39k2h3PIHo'), 'Gotcha.com', 'Cover'],
      [vid('vGZcZp5yJA2eAfZL7drkVUXnk3k'), 'Homepage', 'Web'],
      [img('7oEJoXgvi5hU5bI9WaKd9yqI', 'jpg'), 'All products', 'Web'],
      [vid('JR02ySyqkjN3OBDqdFs4VDyCRCU'), 'Lookbook', 'Web'],
      [vid('RfMUuhZ8ZTam6OKtnZ5XSpJBg0'), 'Shop', 'Web'],
      [img('ynMl1Ae4Wb7hLq1bjfSHxdz2Q'), 'Product page', 'Web'],
      [img('0I8s9LzEhXr0mr3OH9idLgkwf0', 'png', { bg: GOTCHA }), 'Hoodie', 'Product'],
      [img('O7JRGjqRxFqTZo4a1GpmqfUTqaQ'), 'Campaign', 'Photography'],
      [vid('j8UU7HMk8W9eJlxdHiwZpk1MwPc'), 'Mobile', 'Web'],
    ],
    cover: 'PnLCLGksDl0r9Ep9D39k2h3PIHo',
    layout: [   // v1 paired the lookbook with an icon sheet (SVG) that is not in this set
      F('PnLCLGksDl0r9Ep9D39k2h3PIHo'),
      F(P(GOTCHA, 1047, 708, [K('vGZcZp5yJA2eAfZL7drkVUXnk3k', 785, 481, 8)]), 1047, 708),
      F(P(GOTCHA, 1047, 1591, [K('7oEJoXgvi5hU5bI9WaKd9yqI', 785, 1342, 8)]), 1047, 1591),
      R('JR02ySyqkjN3OBDqdFs4VDyCRCU', null, 519, 511),
      F(P(GOTCHA, 1047, 708, [K('RfMUuhZ8ZTam6OKtnZ5XSpJBg0', 785, 481, 8)]), 1047, 708),
      F(P(GOTCHA, 1047, 728, [K('ynMl1Ae4Wb7hLq1bjfSHxdz2Q', 785, 490)]), 1047, 728),
      R(P(GOTCHA, 519, 512, [K('0I8s9LzEhXr0mr3OH9idLgkwf0', 286, 384)]), 'O7JRGjqRxFqTZo4a1GpmqfUTqaQ', 519, 512),
      F(P(GOTCHA, 1047, 624, [K('j8UU7HMk8W9eJlxdHiwZpk1MwPc', 233, 504, 20)]), 1047, 624),
    ],
  },
  {
    id: 'don-julio', slug: 'don-julio',
    title: 'Four Devotions', client: 'Don Julio', year: 2022,
    role: 'Design + Motion + Art Direction', agency: 'Grow',
    disciplines: ['web', 'motion'],
    description: "During the height of the pandemic, Don Julio sought to maintain a connection with its core audience. As the design lead at Grow, I spearheaded the creation of an immersive, interactive brand experience. This digital tour transported users to the heart of Don Julio's legacy, offering a virtual exploration of the distillery and the brand's homeland. Users get to experience real stories from real employees, and explore interactive WebGL scenes uncovering interesting facts about the brand along the way.",
    assets: [
      [img('mIgikRgM9MOcdKulTAnQ5p61pYQ'), 'Four Devotions', 'Cover'],
      [vid('g2CTu6S0Blg0MaMRAo00jsY6oak'), 'Four Devotions', 'Site walkthrough'],
      [vid('C3dSKtEYIA1S8IzUb9k7Gr6G4I'), 'The fields', 'WebGL scene'],
      [img('WHtp9niqBDTLp61YRS10IBWto0Y'), 'The jimador', 'Photography'],
      [vid('FcHURMvPPMQH0cyxtmX7SW9qcE'), 'Mobile', 'Web'],
      [vid('wpjaZDSVJwG4omvHzDxmWbxk3o'), 'The heart of the agave', 'Film'],
      [vid('BoT8IzxM1b2hayWFXUs049lmZe4'), 'Type', 'Motion'],
      [img('eNzYVJg4QoJNfU2q3UYQnklMcY4'), 'Soil', 'Photography'],
      [vid('7V2hwegmxB4uaNU8TwmbCywOrYE'), 'Four Devotions', 'Film'],
    ],
    cover: 'mIgikRgM9MOcdKulTAnQ5p61pYQ',
    layout: [
      F('mIgikRgM9MOcdKulTAnQ5p61pYQ'),
      F(P(DJ, 1047, 708, [K('g2CTu6S0Blg0MaMRAo00jsY6oak', 785, 523, 8)]), 1047, 708),
      F(P(DJ, 1047, 708, [K('C3dSKtEYIA1S8IzUb9k7Gr6G4I', 785, 523, 8)]), 1047, 708),
      R('WHtp9niqBDTLp61YRS10IBWto0Y', P(DJ, 519, 520, [K('FcHURMvPPMQH0cyxtmX7SW9qcE', 213, 461, 16)]), 519, 520),
      F(P(DJ, 1047, 708, [K('wpjaZDSVJwG4omvHzDxmWbxk3o', 785, 523, 8)]), 1047, 708),
      R(P(DJ, 519, 520, [K('BoT8IzxM1b2hayWFXUs049lmZe4', 213, 461, 16)]), 'eNzYVJg4QoJNfU2q3UYQnklMcY4', 519, 520),
      F('7V2hwegmxB4uaNU8TwmbCywOrYE'),
    ],
  },
  {
    id: 'firefly-assets', slug: 'firefly-assets',
    title: 'Firefly Assets', client: 'Adobe Firefly', year: 2025,
    role: 'Image generation', agency: null,
    disciplines: ['campaign'],
    // TODO(Josh): draft description, please review
    description: "A set of generated images made with Adobe Firefly: portraits, still lifes and scenes explored as a library of campaign-ready assets.",
    assets: [
      [img('genai-soft-chair'), 'Soft chair', 'Generative image'],
      [img('genai-wildflowers'), 'Wildflowers', 'Generative image'],
      [img('genai-reach'), 'Reach', 'Generative image'],
      [img('genai-stairway'), 'Stairway', 'Generative image'],
      [img('genai-grin'), 'Grin', 'Generative image'],
      [img('genai-flower-vase'), 'Flower vase', 'Generative image'],
      [img('genai-poodles'), 'Poodles', 'Generative image'],
      [img('genai-backhand'), 'Backhand', 'Generative image'],
      [img('genai-mid-jump'), 'Mid-jump', 'Generative image'],
      [img('genai-glass-amber'), 'Molten glass, amber', 'Generative image'],
      [img('genai-glass-lavender'), 'Molten glass, lavender', 'Generative image'],
      [img('genai-reach-2'), 'Reach, take two', 'Generative image'],
      [img('genai-above-clouds'), 'Above the clouds', 'Generative image'],
      [img('genai-sneaker-bouquet'), 'Sneaker bouquet', 'Generative image'],
      [img('genai-pink-palm'), 'Pink palm', 'Generative image'],
      [img('genai-orange-hoodie'), 'Orange hoodie', 'Generative image'],
      [img('genai-sneaker-arch'), 'Sneaker arch', 'Generative image'],
      [img('genai-lunch'), 'Lunch', 'Generative image'],
      [img('genai-iced-coffee'), 'Iced coffee', 'Generative image'],
      [img('genai-marigolds'), 'Marigolds', 'Generative image'],
      [img('genai-shadow-stripes'), 'Shadow stripes', 'Generative image'],
      [img('genai-light-beam'), 'Light beam', 'Generative image'],
      [img('genai-holographic'), 'Holographic', 'Generative image'],
      [img('genai-quiet-room'), 'Quiet room', 'Generative image'],
      [img('genai-red-portrait'), 'Red portrait', 'Generative image'],
      [img('genai-orchids'), 'Orchids', 'Generative image'],
      [img('genai-tulip'), 'Tulip', 'Generative image'],
    ],
    cover: 'genai-soft-chair',
    layout: [
      R('genai-soft-chair', 'genai-wildflowers', 519, 665),
      R('genai-reach', 'genai-stairway', 519, 665),
      R('genai-grin', 'genai-flower-vase'),
      R('genai-poodles', 'genai-backhand', 519, 690),
      R('genai-mid-jump', 'genai-glass-amber', 519, 385),
      R('genai-glass-lavender', 'genai-reach-2', 519, 720),
      F('genai-above-clouds'),
      R('genai-sneaker-bouquet', 'genai-pink-palm', 519, 675),
      R('genai-orange-hoodie', 'genai-sneaker-arch', 519, 690),
      R('genai-lunch', 'genai-iced-coffee', 519, 403),
      R('genai-marigolds', 'genai-shadow-stripes', 519, 760),
      R('genai-light-beam', 'genai-holographic', 519, 690),
      R('genai-quiet-room', 'genai-red-portrait', 519, 690),
      R('genai-orchids', null, 519, 685),
      F('genai-tulip'),
    ],
  },
];

// ---- single pieces ----------------------------------------------------------------
// [media, title, caption, { client, year, disciplines, projectId? }]
export const singles = [
  [img('oY2fukSBKtguFaFBRgn0X1QdE8'), 'Emission', 'Motion study', { client: 'Frame.io', year: 2024, disciplines: ['motion'], projectId: 'frameio-v4-launch' }],
  [img('QGkZ5mXOf1plz0ApqYCWgdWvdnE'), 'Frame.io Wallpaper', 'Brand wallpaper', { client: 'Frame.io', year: 2022, disciplines: ['brand'], projectId: 'frameio-brand-refresh' }],
  [img('55U1BHHhAm8Ic4KcXOyhvMFY1U', 'png'), 'DRYP Anthem Film', 'Out of home', { client: 'Frame.io', year: 2024, disciplines: ['campaign'], projectId: 'frameio-v4-launch' }],
  [vid('IiMO3KJu6BJ28LwytZtjyk2jIU'), 'Light trail', 'Motion study', { client: 'Frame.io', year: 2024, disciplines: ['motion'], projectId: 'frameio-v4-launch' }],
  [img('jRfDoa6pRhTSON0gSuYkR6ghvUY'), 'Dryp', '3D product render', { client: 'Personal', year: 2023, disciplines: ['brand'] }],
  [img('M0lvLJ0AvOs8gE6a5oxgxxvrBw'), 'Dryp cans', '3D packaging', { client: 'Personal', year: 2023, disciplines: ['brand'] }],
  [img('rth5S3qyFzyLC2STRyEg8VXv5I'), 'Cream Jar', '3D product render', { client: 'Personal', year: 2023, disciplines: ['brand'] }],
  [img('t0OElSJx1OCMgSgTHxD74zYvOCM'), 'Homework', 'Wordmark', { client: 'Homework', year: 2021, disciplines: ['brand'] }],
  [vid('DihN8WM6ijEaIioQ4I9Co4Hhmbo'), 'C2C', 'Hardware concept', { client: 'Frame.io', year: 2023, disciplines: ['product', 'motion'] }],
  [vid('rS6lifEzk8uyPeE4EMyFnCvs2w'), 'Blueprint', 'Logo animation', { client: 'Adidas', year: 2018, disciplines: ['motion'], projectId: 'boston-marathon' }],
  [vid('u5V4ZISwo3kPWhGBjv0ya6Nlk'), 'Now playing', 'TV interface', { client: 'Personal', year: 2023, disciplines: ['product'] }],
  [img('H0HWFDE0WbVr8ooRhkmg8HMNPY'), 'Boston Marathon', 'Campaign still', { client: 'Adidas', year: 2018, disciplines: ['campaign'], projectId: 'boston-marathon' }],
  [img('pnQZwwvXazRUzt8ucgQynhRWA'), 'Pixel 5a in hand', 'Retail demo', { client: 'Google', year: 2021, disciplines: ['product'], projectId: 'pixel-5a' }],
  [img('kNYfB7NsH5PNVpX0biFudZzUSBU'), 'Poplin shirt', 'Gotcha.com product page', { client: 'Gotcha', year: 2022, disciplines: ['web'], projectId: 'gotcha' }],
];

// ---- normalise --------------------------------------------------------------------
const slugify = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Placeholder tiles (todo) are hidden until Josh supplies the media: the entries stay in
// the data so they come back by flipping this. A project with nothing else left is skipped.
export const SHOW_PLACEHOLDERS = false;

export function buildCatalogue(manifest = {}, { placeholders = SHOW_PLACEHOLDERS } = {}) {
  const assets = [];
  const used = new Set();
  const uniq = (slug) => { let s = slug, n = 2; while (used.has(s)) s = `${slug}-${n++}`; used.add(s); return s; };
  const mediaOf = (m) => {
    const dims = manifest[m.id] || {};
    const out = { type: m.type, src: m.src || null, width: dims.width || 1600, height: dims.height || 1200, bg: m.bg || null, label: m.label || null };
    if (m.type !== 'placeholder') out.thumb = `/assets/thumb/${m.id}.jpg`;
    if (m.type === 'video') { out.poster = `/assets/poster/${m.id}.jpg`; out.tile = `/assets/tile/${m.id}.mp4`; } // tile: 640px grid proxy; src stays the master
    return out;
  };

  const keep = (m) => placeholders || m.type !== 'placeholder';
  const projectsOut = projects.filter((p) => p.assets.some(([m]) => keep(m))).map((p) => {
    const ids = p.assets.filter(([m]) => keep(m)).map(([m, title, caption, o = {}]) => {
      assets.push({
        id: m.id, slug: uniq(`${p.slug}-${slugify(title)}`), title, caption: caption || '',
        client: o.client || p.client, year: o.year || p.year, disciplines: o.disciplines || p.disciplines,
        media: mediaOf(m), projectId: p.id, inProject: true,
      });
      return m.id;
    });
    const { assets: _a, layout, ...rest } = p;
    const out = { ...rest, assets: ids };
    if (layout) {
      const cellIds = (c) => (c.panel ? c.panel.kids.map((k) => k.id) : [c.id]);
      for (const id of layout.flatMap((r) => r.cells.flatMap(cellIds))) {
        if (!p.assets.some(([m]) => m.id === id)) throw new Error(`Project ${p.id}: layout names ${id}, which is not one of its assets`);
      }
      // a hidden placeholder drops out of its row; a row or panel left empty goes too
      out.layout = layout.map((r) => ({ ...r, cells: r.cells.map((c) => (c.panel ? { panel: { ...c.panel, kids: c.panel.kids.filter((k) => ids.includes(k.id)) } } : c)).filter((c) => (c.panel ? c.panel.kids.length : ids.includes(c.id))) })).filter((r) => r.cells.length);
    }
    return out;
  });

  singles.filter(([m]) => keep(m)).forEach(([m, title, caption, o]) => {
    assets.push({ id: m.id, slug: uniq(slugify(title)), title, caption, client: o.client, year: o.year, disciplines: o.disciplines, media: mediaOf(m), projectId: o.projectId || null, inProject: false });
  });

  projectsOut.forEach((p) => {
    if (!assets.find((a) => a.id === p.cover)) {
      if (placeholders) throw new Error(`Project ${p.id}: cover ${p.cover} is not an asset`);
      p.cover = p.assets[0];                                   // the cover was a hidden placeholder
    }
  });
  const ids = assets.map((a) => a.id);
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup) throw new Error(`Duplicate asset id ${dup}`);

  return { assets, projects: projectsOut };
}
