window.MARKETS_DB = {
  IT: {
    code: "IT",
    cities: [
      "Milano", "Brescia", "Bergamo", "Verona", "Padova", "Treviso", "Udine", "Trento",
      "Torino", "Genova", "Bologna", "Modena", "Parma", "Ravenna", "Faenza", "Rimini",
      "Firenze", "Perugia", "Ancona", "Pesaro", "Roma", "Pescara", "Napoli", "Salerno",
      "Bari", "Lecce", "Taranto", "Cosenza", "Reggio Calabria",
      "Palermo", "Catania", "Messina", "Siracusa", "Ragusa", "Trapani",
      "Cagliari", "Sassari", "Olbia", "Nuoro", "Oristano"
    ],
    waves: [
      "showroom serramenti finestre pvc alluminio rivenditore",
      "vendita installazione infissi pvc porte interne portoncini",
      "portoni sezionali garage tapparelle frangisole zanzariere",
      "serramentista posa infissi pergole bioclimatiche showroom"
    ],
    contactPaths: ["/contatti", "/chi-siamo", "/note-legali", "/privacy-policy"],
    vatRegex: /(?:P\.?\s*IVA|Partita\s*IVA|C\.?F\.?|IT)\s*[:.\-]?\s*(IT\s*\d{11}|\b\d{11}\b)/i,
    vatFormat: (m) => {
      const clean = (m[1] || "").replace(/\s+/g, "");
      return clean.startsWith("IT") ? clean : "IT" + clean;
    },
    entityRegex: /\b(S\.?R\.?L\.?S?|S\.?P\.?A\.?|S\.?N\.?C\.?|S\.?A\.?S\.?)\b/i,
    productTags: [
      { rx: /pvc/i, tag: "PVC Windows" },
      { rx: /allumini/i, tag: "Aluminum" },
      { rx: /legno/i, tag: "Timber" },
      { rx: /portoncini|porte/i, tag: "Doors" },
      { rx: /garage|sezionali/i, tag: "Garage Doors" },
      { rx: /frangisole|tapparelle|persiane/i, tag: "Shutters/Sunscreens" },
      { rx: /zanzarier/i, tag: "Mosquito Nets" },
      { rx: /pergol/i, tag: "Pergolas" }
    ]
  },

  DE: {
    code: "DE",
    cities: [
      "München", "Nürnberg", "Augsburg", "Regensburg", "Stuttgart", "Karlsruhe", "Freiburg", "Mannheim",
      "Frankfurt am Main", "Wiesbaden", "Kassel", "Mainz", "Saarbrücken", "Köln", "Düsseldorf", "Dortmund",
      "Münster", "Aachen", "Bielefeld", "Hannover", "Braunschweig", "Bremen", "Hamburg", "Kiel", "Lübeck",
      "Rostock", "Berlin", "Potsdam", "Magdeburg", "Halle", "Leipzig", "Dresden", "Erfurt"
    ],
    waves: [
      "Fensterbau Ausstellung Kunststofffenster Aluminiumfenster Fachhändler",
      "Bauelemente Haustüren Fenster Montage Fachbetrieb GmbH",
      "Garagentore Sektionaltore Rollläden Raffstoren Fachhandel",
      "Fenster Türen Showroom Insektenschutz Pergola Terrassendach"
    ],
    contactPaths: ["/impressum", "/kontakt", "/datenschutz"],
    vatRegex: /(?:USt-IdNr\.?|Umsatzsteuer-ID|DE\s*\d{9}|HRB\s*\d{3,7}|HRA\s*\d{3,7})\s*[:.\-]?\s*(DE\s*\d{9}|HR[BA]\s*\d{3,7})?/i,
    vatFormat: (m) => (m[0] || "").replace(/\s+/g, " ").trim().toUpperCase(),
    entityRegex: /\b(GmbH\s*&\s*Co\.?\s*KG|GmbH|AG|UG|e\.?K\.?|OHG|KG)\b/i,
    productTags: [
      { rx: /kunststoff|pvc/i, tag: "PVC Windows" },
      { rx: /alu/i, tag: "Aluminum" },
      { rx: /holz/i, tag: "Timber" },
      { rx: /haustür|türen/i, tag: "Doors" },
      { rx: /garagentor|sektionaltor/i, tag: "Garage Doors" },
      { rx: /rollläden|rollladen|raffstor/i, tag: "Shutters/Raffstore" },
      { rx: /insektenschutz/i, tag: "Mosquito Nets" },
      { rx: /pergola|terrassendach/i, tag: "Pergolas" }
    ]
  },

  FR_CLUSTER: {
    code: "FR+BE+CH",
    cities: [
      "Lyon", "Grenoble", "Annecy", "Marseille", "Nice", "Toulon", "Montpellier", "Toulouse",
      "Bordeaux", "Nantes", "Rennes", "Paris", "Rouen", "Lille", "Reims", "Strasbourg", "Metz", "Dijon",
      "Bruxelles", "Liège", "Charleroi", "Namur", "Mons", "Antwerpen", "Gent", "Brugge", "Leuven", "Hasselt",
      "Genève", "Lausanne", "Fribourg", "Sion", "Zürich", "Basel", "Bern", "Luzern", "St. Gallen", "Lugano"
    ],
    waves: [
      "menuiserie pvc alu showroom fenêtres portes revendeur installateur",
      "vente pose fenêtres portes d'entrée volets roulants brise-soleil",
      "portes de garage sectionnelles pergolas bioclimatiques moustiquaires",
      "schrijnwerkerij ramen en deuren pvc aluminium toonzaal"
    ],
    contactPaths: ["/mentions-legales", "/contact", "/a-propos", "/impressum"],
    vatRegex: /(?:SIRET\s*[:.\-]?\s*\d[\d\s]{12,16}|SIREN\s*[:.\-]?\s*\d[\d\s]{8,11}|FR\s*[A-Z0-9]{2}\s*\d{9}|BE\s*0?\d{3}[.\s]?\d{3}[.\s]?\d{3}|CHE[-\s]?\d{3}\.\d{3}\.\d{3})/i,
    vatFormat: (m) => (m[0] || "").replace(/\s+/g, " ").trim().toUpperCase(),
    entityRegex: /\b(S\.?A\.?S\.?U?|S\.?A\.?R\.?L\.?|E\.?U\.?R\.?L\.?|S\.?A\.?|S\.?R\.?L\.?|B\.?V\.?|N\.?V\.?|GmbH|AG)\b/i,
    productTags: [
      { rx: /pvc/i, tag: "PVC Windows" },
      { rx: /alu/i, tag: "Aluminum" },
      { rx: /bois|hout|holz/i, tag: "Timber" },
      { rx: /porte|deur|tür/i, tag: "Doors" },
      { rx: /garage/i, tag: "Garage Doors" },
      { rx: /volet|brise-soleil|bso|rolluik/i, tag: "Shutters/BSO" },
      { rx: /moustiquaire|vliegenraam/i, tag: "Mosquito Nets" },
      { rx: /pergola/i, tag: "Pergolas" }
    ]
  },

  NL: {
    code: "NL",
    cities: [
      "Eindhoven", "Tilburg", "Breda", "'s-Hertogenbosch", "Helmond",
      "Rotterdam", "Den Haag", "Leiden", "Dordrecht", "Amsterdam", "Haarlem", "Alkmaar",
      "Utrecht", "Amersfoort", "Almere", "Arnhem", "Nijmegen", "Apeldoorn",
      "Zwolle", "Enschede", "Deventer", "Groningen", "Leeuwarden", "Assen", "Maastricht", "Venlo", "Middelburg"
    ],
    waves: [
      "kunststof kozijnen aluminium kozijnen showroom montage B.V.",
      "ramen en deuren schuifpuien voordeuren leverancier showroom",
      "sectionale garagedeuren rolluiken zonwering screens dealer",
      "horren terrasoverkapping pergola kozijnen specialist"
    ],
    contactPaths: ["/contact", "/over-ons", "/algemene-voorwaarden", "/colofon", "/privacy"],
    vatRegex: /(?:BTW(?:-id|-nummer)?\s*[:.\-]?\s*(NL\s*\d{9}\s*B\s*\d{2})|\b(NL\d{9}B\d{2})\b|(?:K\.?v\.?K\.?(?:-nummer)?)\s*(?:[A-Za-z]+\s*)?[:.\-]?\s*(\b\d{8}\b))/i,
    vatFormat: (m) => {
      const raw = m[1] || m[2] || (m[3] ? "KVK-" + m[3] : m[0]);
      return String(raw || "").replace(/\s+/g, "").toUpperCase();
    },
    entityRegex: /\b(B\.?V\.?|N\.?V\.?|V\.?O\.?F\.?)\b/i,
    productTags: [
      { rx: /kunststof|pvc/i, tag: "Kunststof/PVC Kozijnen" },
      { rx: /aluminium|alu/i, tag: "Aluminum Kozijnen" },
      { rx: /hout/i, tag: "Timber Kozijnen" },
      { rx: /deur|voordeur|schuifpui/i, tag: "Doors/Schuifpuien" },
      { rx: /garagedeur/i, tag: "Garage Doors" },
      { rx: /rolluik|zonwering|screen/i, tag: "Shutters/Zonwering" },
      { rx: /horren|inzethor/i, tag: "Mosquito Nets" },
      { rx: /pergola|overkapping/i, tag: "Pergolas" }
    ]
  },

  GB: {
    code: "GB",
    cities: [
      "Manchester", "Leeds", "Sheffield", "Liverpool", "Newcastle upon Tyne", "Nottingham",
      "Birmingham", "Leicester", "Coventry", "Bristol", "Reading", "Southampton", "Brighton",
      "London", "Milton Keynes", "Norwich", "Cambridge", "Exeter", "Cardiff", "Swansea",
      "Edinburgh", "Glasgow", "Aberdeen", "Belfast"
    ],
    waves: [
      "uPVC aluminium windows and doors showroom installer Ltd",
      "double glazing bifold sliding patio doors trade supplier",
      "composite entrance doors sectional roller garage doors showroom",
      "architectural glazing timber windows shutters blinds company"
    ],
    contactPaths: ["/contact", "/contact-us", "/about-us", "/terms"],
    vatRegex: /(?:VAT\s*(?:Reg(?:istration)?|No\.?|Number)?\s*[:.\-]?\s*(?:GB)?\s*\d{9}|Company\s*(?:Reg(?:istration)?|No\.?|Number)\s*[:.\-]?\s*[A-Z0-9]{8})/i,
    vatFormat: (m) => (m[0] || "").replace(/\s+/g, " ").trim().toUpperCase(),
    entityRegex: /\b(Ltd\.?|Limited|PLC|LLP)\b/i,
    productTags: [
      { rx: /upvc|pvc/i, tag: "uPVC Windows" },
      { rx: /aluminium|aluminum|bifold/i, tag: "Aluminum/Bifolds" },
      { rx: /timber|sash/i, tag: "Timber" },
      { rx: /composite|entrance|door/i, tag: "Doors" },
      { rx: /garage|roller/i, tag: "Garage Doors" },
      { rx: /shutter|blind/i, tag: "Shutters" }
    ]
  },

  US: {
    code: "US",
    cities: [
      "Boston MA", "Hartford CT", "Newark NJ", "New York NY", "Philadelphia PA", "Pittsburgh PA",
      "Baltimore MD", "Charlotte NC", "Raleigh NC", "Atlanta GA", "Miami FL", "Tampa FL", "Orlando FL",
      "Chicago IL", "Detroit MI", "Columbus OH", "Indianapolis IN", "Minneapolis MN", "Milwaukee WI",
      "Dallas TX", "Houston TX", "Austin TX", "Denver CO", "Salt Lake City UT", "Phoenix AZ",
      "Seattle WA", "Portland OR", "San Diego CA", "Los Angeles CA", "Nashville TN"
    ],
    waves: [
      "European tilt and turn windows doors dealer showroom installer",
      "custom vinyl aluminum windows patio doors contractor showroom",
      "fenestration window and door replacement showroom LLC",
      "overhead sectional garage doors exterior shutters dealer Inc"
    ],
    contactPaths: ["/contact", "/contact-us", "/about", "/about-us"],
    vatRegex: /(?:EIN\s*[:.\-]?\s*\d{2}-\d{7}|(?:License|Lic\.?|ROC|CSLB|HIC)\s*#?\s*[:.\-]?\s*[A-Z0-9\-]{5,12}|(?:[A-Z][a-zA-Z0-9&\s]{2,26}\s+(?:LLC|Inc\.|Corp\.|Corporation)))/,
    vatFormat: (m) => (m[0] || "").replace(/\s+/g, " ").trim(),
    entityRegex: /\b(LLC|L\.?L\.?C\.?|Inc\.?|Incorporated|Corp\.?|Corporation)\b/i,
    productTags: [
      { rx: /vinyl|upvc|pvc|tilt/i, tag: "Vinyl/Euro PVC" },
      { rx: /aluminum|aluminium/i, tag: "Aluminum" },
      { rx: /wood|clad|timber/i, tag: "Wood/Clad" },
      { rx: /entry|patio|sliding|door/i, tag: "Doors" },
      { rx: /garage|overhead/i, tag: "Garage Doors" },
      { rx: /shutter|shade|screen/i, tag: "Shutters/Screens" }
    ]
  }
};
