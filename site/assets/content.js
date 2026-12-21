/* Starting content. Everything here can be changed in the site editor (davidgambal.com/admin). Once the editor has published, the site uses data/content.json instead. */
(function () {
  'use strict';
  var STRAPS = 'https://www.steveweissmusic.com/products/gambal-music-cymbal-straps-1-pair';

  // Sample gallery: free stock photos from Unsplash (unsplash.com/license), shown straight from
  // Unsplash, so they need an internet connection. Each is [photo id, description].
  var STOCK = {
    'on-stage': [['1549223565-49541e8416dc', 'Drummer playing on stage'], ['1777730933589-754048c25864', 'A marimba and drum set on a stage'],
      ['1588032786045-59cefda005c0', 'Drummer playing a kit on stage'], ['1600779547877-be592ef5aad3', 'Instruments on a stage in blue light and haze'],
      ['1524230659092-07f99a75c013', 'Drummer mid-performance'], ['1708961465136-e24550f3acd5', 'A drum set waiting on stage'],
      ['1524368535928-5b5e00ddc76b', 'A band performing for a crowd'], ['1459749411175-04bf5292ceea', 'Stage lights over a concert crowd']],
    'rehearsals': [['1777730917106-354fa013be29', 'Two mallets resting on a vibraphone'], ['1503506584117-5ed92741077a', 'Drummer holding sticks behind the kit'],
      ['1519892300165-cb5542fb47c7', 'Drumsticks resting on a drum'], ['1571327073757-71d13c24de30', 'A snare drum'],
      ['1786729950772-b1b16803793e', 'A cymbal catching warm light'], ['1590377894621-65093facaef0', 'Drummer working through a part']],
    'ensembles': [['1719753458800-c09cfb167ac5', 'A conductor and orchestra in a concert hall'], ['1598332134565-80c65c428c64', 'A drumline in white uniforms'],
      ['1519412666065-94acb3f8838f', 'An orchestra performing'], ['1763219353007-d5b2600443dd', 'A marching band on the field'],
      ['1745328597533-3df3e5db2dec', 'An orchestra on a concert stage'], ['1759502418465-62fb7c781e73', 'An orchestra under spotlights']],
    'clinics': [['1548895342-cbe56c360e2a', 'Sticks raised over a row of percussion'], ['1523689119443-df96632084a1', 'A hand-drum circle outdoors'],
      ['1779200929467-2a7e3245833b', 'Adults at a music workshop'], ['1616382519098-57806dfc551a', 'Drummers rehearsing outside'],
      ['1617052241384-b24d3ebce241', 'Band members playing together']],
    'students': [['1774558396250-1571cdddc61c', 'A young student playing xylophone with mallets'], ['1776073250790-d2e46f516a08', 'Hands on a djembe'],
      ['1758612897794-3bbd1798ca31', 'A lesson at home'], ['1780039298271-f3e1318eb3ae', 'Handbells and xylophones ready for class'],
      ['1696522732406-065ef560da8c', 'A teacher and student at the piano']],
    'workshop': [['1788296817269-8df0458ab799', 'Tools on a workbench in a sunlit workshop'], ['1659930087003-2d64e33181f7', 'Marking a line on a wooden board'],
      ['1679797850019-3d0d8659a695', 'Shaping a piece of wood'], ['1497219055242-93359eeed651', 'Carving with a chisel'],
      ['1761544775659-aaa6fa2e5b3d', 'Woodworking tools on the wall'], ['1779031242515-205111711b23', 'Working wood at the bench']],
    'early-days': [['1639274032746-22a80d3f6636', 'A drum set in black and white'], ['1620726990396-e0e479cf4f04', 'An old drum set'],
      ['1570372323342-7d843e3d80ac', 'A row of snare drums'], ['1721179389414-8c3f507e2bc2', 'A drummer in black and white'],
      ['1445375011782-2384686778a0', 'Musicians with their instruments']],
    'kitchen': [['1597362925123-77861d3fbac7', 'Fresh vegetables'], ['1592578630143-fac65cda7a67', 'A bowl of salad'],
      ['1579150877125-53b49ce88315', 'Vegetables on a chopping board'], ['1737625854730-56e11fcaff17', 'Dinner cooking on the stove'],
      ['1612108438004-257c47560118', 'A vegetable bowl'], ['1605522283494-4901a98d458e', 'Sliced vegetables ready to cook']],
    'on-the-road': [['1469854523086-cc02fe5d8800', 'A van on the open road'], ['1494783367193-149034c05e8f', 'A long road toward the mountains'],
      ['1486673748761-a8d18475c757', 'A straight road through the trees'], ['1504598318550-17eba1008a68', 'Planning the route on a map'],
      ['1500530855697-b586d89ba3ee', 'A road through the rocks']],
    'friends': [['1567361672830-f7aa558ec4e3', 'Friends playing music together'], ['1528808643989-d381fb9a856e', 'Two friends playing guitar'],
      ['1565035010268-a3816f98589a', 'Watching a band from the crowd'], ['1512404871764-1cf03a297841', 'A bass player on stage'],
      ['1761956326695-cde59a437115', 'Friends posing for a photo']]
  };
  var seed = 0;
  function album(id, title, cat) {
    var p = (STOCK[id] || []).map(function (s) {
      seed++;
      return { id: 'p' + seed, src: 'https://images.unsplash.com/photo-' + s[0] + '?auto=format&fit=max&q=75&w=1800', alt: s[1], caption: '' };
    });
    return { id: id, slug: id, title: title, categoryId: cat, description: 'Sample album of stock photos: replace them with real ones in the editor.', cover: p.length ? p[0].id : '', photos: p };
  }

  window.GAMBAL_DEFAULTS = {
    version: 2,
    settings: {
      siteTitle: 'David Gambal',
      seoDescription: 'David Gambal: percussionist, arranger and instructor. The story of Gambal Mallets, lessons, podcasts, videos and photos.',
      contactEmail: '',
      social: { youtube: '', instagram: '', facebook: '' },
      footerLink: { label: 'Gambal cymbal straps at Steve Weiss Music', url: STRAPS },
      // shown under the homepage buttons and in the footer
      artistLink: { label: 'Innovative Percussion Artist Profile', url: 'https://www.innovativepercussion.com/artists/david_gambal' }
    },
    home: {
      eyebrow: 'Percussionist · Arranger · Instructor',
      heading: 'David Gambal',
      welcome: 'A short welcome from David goes here: two or three sentences about his work as a performer, arranger and teacher.',
      primaryLabel: 'Watch & listen',
      secondaryLabel: 'Get in touch',
      heroImage: '',
      recentMode: 'auto',
      recentIds: []
    },
    sections: [
      {
        id: 's-mallets', type: 'page', slug: 'gambal-mallets', title: 'Gambal Mallets', menuTitle: 'Gambal Mallets', visible: true,
        html: '<p>A short introduction to Gambal Mallets goes here.</p>' +
          '<h2>How it started</h2><p>The story of the first pair: when and why David made them, and who played them first.</p>' +
          '<h2>Through the years</h2><p>Milestones, models and the players and ensembles who used them.</p>' +
          '<ul><li>A milestone</li><li>Another milestone</li><li>And another</li></ul>' +
          '<h2>Today</h2><p>Where the mallets are now, and where to find them.</p>'
      },
      {
        id: 's-products', type: 'products', slug: 'products', title: 'Products', menuTitle: 'Products', visible: true,
        html: '<p>A sentence or two introducing David\'s products goes here.</p>',
        products: [
          {
            id: 'pr1', name: 'Gambal cymbal straps', image: '',
            description: 'A line or two about the straps goes here: what makes them different, materials, and who they are for.',
            buttonLabel: 'Buy at Steve Weiss Music', url: STRAPS
          }
        ]
      },
      {
        id: 's-about', type: 'page', slug: 'about', title: 'About David', menuTitle: 'About David', visible: true,
        html: '<p>David\'s story goes here: where he grew up, how he started playing, and the teachers who shaped him.</p>' +
          '<h2>Performing</h2><p>Ensembles, venues and highlights.</p><h2>Arranging</h2><p>The kinds of groups he writes for.</p>' +
          '<h2>Teaching</h2><p>Students, programs, clinics and masterclasses.</p>'
      },
      {
        id: 's-media', type: 'media', slug: 'podcasts-videos', title: 'Podcasts & Videos', menuTitle: 'Podcasts & Videos', visible: true,
        html: '<p>Interviews, lessons and performances. The newest are always at the top.</p>',
        items: [
          { id: 'm1', title: '[Podcast episode title]', type: 'podcast', date: '2026-11-20', url: '', description: 'A sentence about this episode.', pinned: false },
          { id: 'm2', title: '[Lesson video title]', type: 'lesson', date: '2026-10-02', url: '', description: 'A sentence about this lesson.', pinned: false },
          { id: 'm3', title: '[Performance video title]', type: 'performance', date: '2026-08-14', url: '', description: 'A sentence about this performance.', pinned: false },
          { id: 'm4', title: '[Podcast episode title]', type: 'podcast', date: '2026-06-30', url: '', description: 'A sentence about this episode.', pinned: false },
          { id: 'm5', title: '[Lesson video title]', type: 'lesson', date: '2026-04-11', url: '', description: 'A sentence about this lesson.', pinned: false },
          { id: 'm6', title: '[Interview title]', type: 'interview', date: '2026-02-03', url: '', description: 'A sentence about this interview.', pinned: false }
        ]
      },
      {
        id: 's-gallery', type: 'gallery', slug: 'gallery', title: 'Gallery', menuTitle: 'Gallery', visible: true,
        html: '<p>Photos from performances, teaching and life along the way.</p>',
        categories: [
          { id: 'c1', name: 'Performing' },
          { id: 'c2', name: 'Teaching' },
          { id: 'c3', name: 'Gambal Mallets' },
          { id: 'c4', name: 'Life & friends' }
        ],
        albums: [
          album('on-stage', 'On stage', 'c1'),
          album('rehearsals', 'Rehearsals', 'c1'),
          album('ensembles', 'Ensembles', 'c1'),
          album('clinics', 'Clinics & masterclasses', 'c2'),
          album('students', 'Students', 'c2'),
          album('workshop', 'The mallet workshop', 'c3'),
          album('early-days', 'The early days', 'c3'),
          album('kitchen', 'In the kitchen', 'c4'),
          album('on-the-road', 'On the road', 'c4'),
          album('friends', 'Friends & colleagues', 'c4')
        ]
      },
      {
        id: 's-plant', type: 'page', slug: 'plant-based-living', title: 'Plant-Based Living', menuTitle: 'Plant-Based Living', visible: true,
        html: '<p>Why David eats a whole-foods, plant-based diet, and what it has meant for him.</p>' +
          '<h2>Favorite recipes</h2><p>A recipe or two goes here.</p><ol><li>First step</li><li>Second step</li><li>Third step</li></ol>' +
          '<h2>Resources</h2><p>Books, films and websites he recommends.</p>'
      },
      {
        id: 's-contact', type: 'contact', slug: 'contact', title: 'Contact', menuTitle: 'Contact', visible: true,
        html: '<p>For lessons, arranging, clinics or anything else, send David a note and he\'ll get back to you.</p>',
        reasons: ['Lessons', 'Arranging', 'Clinics or masterclasses', 'Products', 'Something else']
      }
    ]
  };
})();
