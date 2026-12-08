/**
 * Colonial Settlement Names — Civ VII UI script
 *
 * Settlements founded in Distant Lands get colonial-style names: first from a
 * curated list of real historical colonies for the civ, then from a "New ___"
 * pattern built on homeland settlement names. Your first colony brings a
 * Colonial Charter (a document on screen); the charter chosen shapes how later colonies are
 * named. Other civs' colonies are named too, where the game allows renaming
 * them.
 *
 * Spots marked VERIFY depend on engine API details; every call is wrapped so a
 * wrong guess logs and skips rather than breaking the game UI.
 */
(() => {

const LOG = "[ColonialNames]";
let DEBUG = true; // set false once it works (also in the chronicle's Settings)

// ------------------------------------------------- Curated colonial names
// Real historical colonies, trading posts, frontier forts and renamed
// conquests for each civ, used in order. Keys marked VERIFY KEY are guesses at
// the CivilizationType string.
const CURATED = {
  // ---------------------------------------------------------------- Antiquity
  CIVILIZATION_AKSUM: [ // Red Sea ports and the Aksumite occupation of Himyar
    "Adulis", "Avalites", "Najran", "Zafar", "Ma'rib", "Muza",
    "Dahlak Kebir", "Qohaito", "Matara", "Saba", "Sana'a",
    "Aden", "Shabwa", "Qana'", "Baraqish", "Sirwah",
  ],
  CIVILIZATION_ASSYRIA: [ // VERIFY KEY — Old Assyrian trading colonies (karum) and "Kar-" refoundings
    "Kanesh", "Hattush", "Durhumit", "Purushattum", "Wahshushana",
    "Kar-Shalmaneser", "Kar-Ashurnasirpal", "Kar-Esarhaddon", "Kar-Sennacherib",
    "Kar-Tukulti-Ninurta", "Dur-Katlimmu", "Dur-Sharrukin",
    "Tushhan", "Guzana", "Hadatu", "Imgur-Enlil", "Kar-Ashur",
  ],
  CIVILIZATION_BABYLON: [ // VERIFY KEY — Nabonidus's Arabian oasis towns
    "Tayma", "Dadanu", "Padakku", "Hibra", "Yadihu", "Yatribu",
    "Fadak", "Khaybar",
    "Adummatu", "Teredon", "Gerrha", "Dilmun",
  ],
  CIVILIZATION_CARTHAGE: [ // VERIFY KEY — Punic colonies across the western Mediterranean
    "Qart Hadasht", "Ibossim", "Ziz", "Motya", "Lixus", "Tharros", "Sulki",
    "Nora", "Malaka", "Gadir", "Kerkouane", "Sexi", "Abdera", "Mogador",
    "Leptis", "Hadrumetum", "Rusaddir", "Iol", "Baria", "Tipasa",
  ],
  CIVILIZATION_EGYPT: [ // Nubian fortresses and Levantine garrisons
    "Buhen", "Semna", "Kumma", "Mirgissa", "Askut", "Uronarti", "Sai",
    "Sesebi", "Amara West", "Tombos", "Soleb", "Beth Shean", "Gaza", "Jaffa",
    "Shalfak", "Kuban", "Aniba", "Faras", "Megiddo", "Sharuhen",
  ],
  CIVILIZATION_GAULS: [ // VERIFY KEY — Celtic foundations beyond Gaul; "Novio-" = "new"
    "Noviodunum", "Noviomagus", "Ancyra", "Tavium", "Pessinus", "Mediolanum",
    "Sena Gallica", "Bononia", "Singidunum", "Tylis", "Brigantium", "Segodunum",
    "Vindobona", "Brixia", "Bergomum", "Carnuntum", "Boiodurum",
  ],
  CIVILIZATION_GREECE: [ // apoikiai — Greek colonies
    "Massalia", "Neapolis", "Syrakousai", "Byzantion", "Kyrene", "Taras",
    "Naukratis", "Emporion", "Olbia", "Sinope", "Chersonesos", "Antipolis",
    "Agathe", "Akragas", "Rhegion", "Nikaia",
    "Kroton", "Sybaris", "Phanagoria", "Apollonia", "Pantikapaion", "Lampsakos",
  ],
  CIVILIZATION_HAN: [ // Han commanderies
    "Lelang", "Xuantu", "Dunhuang", "Jiuquan", "Zhangye", "Wuwei",
    "Jiaozhi", "Rinan", "Jiuzhen", "Hepu", "Nanhai", "Yizhou", "Wulei",
    "Zhenfan", "Lintun", "Shuofang", "Wuyuan", "Zhuya", "Cangwu",
  ],
  CIVILIZATION_KHMER: [ // Angkorian provincial centres
    "Phimai", "Lavo", "Phanom Rung", "Muang Singh", "Sukhodaya", "Muang Tam",
    "Preah Khan Kompong Svay", "Sdok Kak Thom", "Jayarajagiri", "Wat Phu",
    "Banteay Chhmar", "Kok Ker", "Phnom Wan", "Sambor Prei Kuk",
  ],
  CIVILIZATION_MAURYA: [ // Ashokan provincial seats and frontier towns
    "Suvarnagiri", "Tosali", "Ujjayini", "Takshashila", "Isila", "Samapa",
    "Kaushambi", "Kalinganagara", "Pushkalavati", "Sopara", "Bharukaccha",
    "Pundranagara", "Girinagara", "Sannati", "Jaugada", "Kapisa",
  ],
  CIVILIZATION_MAYA: [ // coastal trading ports and satellite polities
    "Kuzamil", "Zama", "Chetumal", "Isla Cerritos", "Xcambo", "Cerros",
    "Lamanai", "Lubaantun", "Nim Li Punit", "Uxbenka", "Xelha", "Polé",
    "Xamanha", "Chakanputun", "Nito", "Ecab", "Conil",
  ],
  CIVILIZATION_MISSISSIPPIAN: [ // outlying mound centres (Aztalan was a northern colony)
    "Aztalan", "Toqua", "Town Creek", "Lake Jackson", "Parkin", "Shiloh",
    "Wickliffe", "Winterville", "Kolomoki", "Chucalissa", "Angel", "Kincaid",
    "Spiro", "Etowah", "Ocmulgee", "Hiwassee", "Cofitachequi",
  ],
  CIVILIZATION_PERSIA: [ // Achaemenid satrapal seats and garrisons
    "Kyreskhata", "Daskyleion", "Elephantine", "Bactra", "Maracanda",
    "Hecatompylos", "Drangiana", "Arachosia", "Gandara", "Memphis", "Sardis",
    "Tarsos", "Damaskos", "Artacoana", "Pura",
  ],
  CIVILIZATION_ROME: [ // coloniae and provincial foundations
    "Colonia Agrippina", "Aelia Capitolina", "Augusta Treverorum",
    "Augusta Emerita", "Colonia Ulpia Traiana", "Camulodunum", "Londinium",
    "Eboracum", "Caesaraugusta", "Forum Julii", "Narbo Martius", "Aquincum",
    "Thamugadi", "Emona", "Aquae Sulis",
    "Lugdunum", "Mogontiacum", "Augusta Vindelicorum", "Tarraco", "Lindum Colonia", "Carthago Nova",
  ],
  CIVILIZATION_TONGA: [ // VERIFY KEY — Tuʻi Tonga maritime sphere
    "Talietumu", "Lakeba", "Lomaloma", "ʻUvea", "Futuna", "Niuatoputapu",
    "Niuafoʻou", "Tafahi", "Rotuma",
    "Savaiʻi", "ʻUpolu", "Niue", "Lau",
  ],

  // -------------------------------------------------------------- Exploration
  CIVILIZATION_ABBASID: [ // new Abbasid-era foundations and ribats
    "al-Rafiqa", "al-Hashimiyya", "Surra Man Ra'a", "al-Mutawakkiliyya",
    "al-Abbasiyya", "Raqqada", "al-Qata'i", "Ribat Harthama", "Madinat al-Salam",
    "Sanjan", "Qanbalu", "Siraf",
    "al-Mansura", "Tarsus", "al-Massisa", "Malatya", "al-Askar",
  ],
  CIVILIZATION_BULGARIA: [ // VERIFY KEY — frontier fortresses of the Bulgarian empires
    "Beligrad", "Branichevo", "Vidin", "Sredets", "Prespa", "Morava",
    "Devol", "Drastar", "Kastoria",
    "Ohrid", "Skopie", "Nish", "Melnik", "Bitola", "Odrin",
  ],
  CIVILIZATION_CHOLA: [ // Rajendra's overseas campaigns and the Lanka province
    "Kadaram", "Nakkavaram", "Talaittakkolam", "Ilangasogam", "Mappappalam",
    "Madamalingam", "Mayirudingam", "Ilamuri-desam", "Pannai",
    "Jananathapuram", "Mummudi Cholapuram", "Rajarajapuram",
    "Mantai", "Vengi", "Kollam",
  ],
  CIVILIZATION_DAI_VIET: [ // VERIFY KEY — Nam tiến, the march south
    "Thăng Hoa", "Tư Nghĩa", "Hoài Nhơn", "Thuận Hóa", "Phú Xuân",
    "Quảng Nam", "Khánh Hòa", "Bình Thuận", "Gia Định", "Biên Hòa",
    "Phiên An", "Hà Tiên",
    "Đồng Nai", "Định Tường", "Vĩnh Long", "An Giang", "Phú Yên", "Bình Định",
  ],
  CIVILIZATION_ENGLAND: [ // VERIFY KEY — early English colonies
    "Jamestown", "Roanoke", "New Plymouth", "St. George's", "Salem",
    "Boston", "Providence", "Hartford", "New Haven", "Charles Town",
    "Bridgetown", "St. John's", "Kingston", "New York", "Maryland", 
    "Newfoundland", "Rupert's Land",
    "Annapolis", "Savannah", "Williamsburg", "Philadelphia",
  ],
  CIVILIZATION_GORYEO: [ // VERIFY KEY — secondary capitals and the Nine Forts
    "Seogyeong", "Namgyeong", "Donggyeong", "Yeongju", "Bokju", "Ungju",
    "Gilju", "Hamju", "Gongheomjin", "Tongtaejin", "Sungnyeongjin", "Jinyangjin",
    "Uiju", "Gwiju", "Yongju", "Anju", "Cheolju",
  ],
  CIVILIZATION_HAWAII: [ // voyaging names (no colonial history — legendary/navigational)
    "Kahiki", "Kealaikahiki", "Kuaihelani", "Nuʻumealani", "Kanehunamoku",
    "Moku Hou",
    "Nihoa", "Mokumanamana", "Kaʻula", "Lehua",
  ],
  CIVILIZATION_ICELAND: [ // VERIFY KEY — Norse Greenland and Vinland
    "Brattahlíð", "Garðar", "Eystribyggð", "Vestribyggð", "Hvalsey",
    "Herjólfsnes", "Sandnes", "Leifsbúðir", "Straumfjörður", "Hóp",
    "Markland", "Helluland", "Vinland",
    "Kjalarnes", "Furðustrandir", "Krossanes", "Hafgrímsfjörður", "Einarsfjörður",
  ],
  CIVILIZATION_INCA: [ // frontier fortresses and new administrative centres
    "Tumipampa", "Inkawasi", "Huánuco Pampa", "Pumpu", "Hatun Xauxa",
    "Incallajta", "Samaipata", "Pambamarca", "Ingapirca", "Pucará de Andalgalá",
    "Tambo Colorado", "Vilcashuamán",
    "Kitu", "Caranqui", "Paria", "Oroncota", "Catarpe",
  ],
  CIVILIZATION_MAJAPAHIT: [ // overseas dependencies named in the Nagarakretagama
    "Tumasik", "Tanjungpura", "Kutawaringin", "Sambas", "Barune", "Pahang",
    "Langkasuka", "Kalanten", "Tringgano", "Wandan", "Ambwan", "Dompo",
    "Pasai", "Palembang", "Dharmasraya", "Lamuri", "Makasar", "Bantayan",
  ],
  CIVILIZATION_MING: [ // frontier guards (wei) and Ming Jiaozhi
    "Nurgan", "Jiaozhi", "Hami Wei", "Anding Wei", "Chishi Wei", "Shazhou Wei",
    "Kaiping Wei", "Tieling Wei", "Daning", "Liaodong", "Jianzhou Wei",
    "Ningxia Wei", "Ganzhou Wei", "Xining Wei", "Jiayuguan", "Liaoyang",
  ],
  CIVILIZATION_MONGOLIA: [ // new imperial cities across the khanates
    "Khanbaliq", "Shangdu", "Sarai Batu", "Sarai Berke", "Soltaniyeh",
    "Almaliq", "Beshbaliq", "Ordu-Baliq",
    "Ukek", "Saraychik", "Gulistan", "Majar",
  ],
  CIVILIZATION_NORMAN: [ // Norman conquests in Italy, the Levant, Africa and Wales
    "Aversa", "Melfi", "Messine", "Antioche", "Mahdia", "Tripoli",
    "Pembroke", "Kidwelly", "Haverfordwest", "Cardigan", "Novum Castellum",
    "Palerme", "Salerne", "Bari", "Brecknock", "Striguil",
  ],
  CIVILIZATION_PIRATE_REPUBLIC: [ // VERIFY KEY — pirate havens
    "Nassau", "Port Royal", "Tortuga", "Libertalia", "Île Sainte-Marie",
    "Ocracoke", "Roatán", "Isla de Mona", "Ranter Bay", "Île-à-Vache",
    "Petit-Goâve",
    "Barataria", "Campeche", "Bath Town", "Isla de Pinos",
  ],
  CIVILIZATION_SHAWNEE: [ // Shawnee towns — names travelled with the people
    "Chillicothe", "Piqua", "Wapakoneta", "Prophetstown", "Wakatomika",
    "Lower Shawnee Town", "Sonnontio", "Kispoko Town",
    "Mequachake", "Logstown", "Old Town", "Shawneetown",
  ],
  CIVILIZATION_SILLA: [ // VERIFY KEY — secondary capitals and maritime garrisons
    "Geumgwan", "Jungwon", "Bugwon", "Seowon", "Namwon", "Cheonghaejin",
    "Dangseongjin", "Hyeolgujin", "Sillabang", "Paegangjin",
    "Hanju", "Sakju", "Myeongju", "Jeonju", "Muju",
  ],
  CIVILIZATION_SONGHAI: [ // provincial seats and Saharan outposts
    "Tendirma", "Taghaza", "Agadez", "Walata", "Kukiya", "Kabara",
    "Tillabéri", "Teghaza", "Hombori", "Dirma",
    "Djenné", "Bamba", "Bara", "Arawan", "Tadmekka",
  ],
  CIVILIZATION_SPAIN: [ // real New World foundations
    "Nueva Sevilla", "La Isabela", "Santo Domingo", "San Agustín", "Santa Fe",
    "Villa Rica de la Vera Cruz", "Puerto Real", "Cartagena de Indias",
    "San Cristóbal de la Habana", "Nueva Toledo", "Santiago de los Caballeros",
    "Nueva Córdoba", "Ciudad Real", "Asunción", "Nueva Valencia",
    "Ciudad de los Reyes", "San Juan", "Panamá", "Manila", "Santa María del Buen Aire",
  ],

  // ------------------------------------------------------------------- Modern
  CIVILIZATION_AMERICA: [ // Liberia, the Canal Zone and Pacific bases
    "Monrovia", "Harper", "Greenville", "Clay-Ashland", "Balboa Heights",
    "Pedro Miguel", "Gatun", "Fort Shafter", "Pearl City", "Camp John Hay",
    "Fort Stotsenburg",
    "Olongapo", "Pago Pago", "Coco Solo", "Fort McKinley", "Agana",
  ],
  CIVILIZATION_BUGANDA: [ // lake ports and island/frontier holdings
    "Bulingugwe", "Munyonyo", "Entebbe", "Kigungu", "Ssese", "Buvuma",
    "Buddu", "Kooki",
    "Ggaba", "Kalangala", "Bugala", "Kyaggwe", "Mawokota",
  ],
  CIVILIZATION_FRENCH_EMPIRE: [ // French colonial foundations
    "Nouvelle-Orléans", "Port-Louis", "Saint-Louis", "Fort-de-France",
    "Pondichéry", "Brazzaville", "Libreville", "Philippeville", "Orléansville",
    "Nouméa", "Port-Gentil", "Fort-Dauphin", "Fort-Lamy", "Port-Lyautey",
    "Saint-Pierre", "Cayenne", "Saint-Denis", "Port-au-Prince", "Bône", "Tananarive",
  ],
  CIVILIZATION_GREAT_BRITAIN: [ // VERIFY KEY — 19th-century Empire
    "Victoria", "Adelaide", "Wellington", "Freetown", "Georgetown",
    "Bathurst", "Port Elizabeth", "New Plymouth", "New Westminster",
    "New Glasgow", "Port Blair", "Fort William",
    "Durban", "Hobart", "Brisbane", "Auckland", "Salisbury", "Port Stanley",
  ],
  CIVILIZATION_JOSEON: [ // VERIFY KEY — the Six Garrisons and Four Counties
    "Gyeongwon", "Hoeryeong", "Jongseong", "Onseong", "Gyeongheung",
    "Buryeong", "Yeoyeon", "Jaseong", "Muchang", "Uye", "Waegwan",
    "Samsu", "Gapsan", "Manpo", "Ganggye", "Byeokdong",
  ],
  CIVILIZATION_MEIJI: [ // Japanese colonial-era names
    "Taihoku", "Keijō", "Dairen", "Ryojun", "Toyohara", "Garapan",
    "Shinchiku", "Takao", "Shinkyō", "Kōror", "Shōnan",
    "Heijō", "Fusan", "Jinsen", "Hōten",
  ],
  CIVILIZATION_MEXICO: [ // northern frontier and Pacific claims
    "Nuevo Laredo", "La Mesilla", "Isla de la Pasión", "Ciudad Guerrero",
    "Villa de Ascensión", "Villa Juárez", "Ciudad Hidalgo", "Puerto Ángel",
    "Ciudad Juárez", "Ensenada", "Puerto Peñasco", "Villa Ahumada", "Ciudad Victoria", "Nueva Rosita",
  ],
  CIVILIZATION_MUGHAL: [ // Mughal renamings and new foundations
    "Islamabad", "Jahangirnagar", "Akbarnagar", "Mu'azzamabad", "Aurangabad",
    "Shahjahanabad", "Murshidabad", "Faizabad", "Farrukhabad", "Allahabad",
    "Mustafabad", "Islamnagar", "Fatehabad", "Nurabad", "Jahanabad",
  ],
  CIVILIZATION_NEPAL: [ // VERIFY KEY — Gorkha conquests
    "Almora", "Srinagar", "Doti", "Palpa", "Makwanpur", "Ilam", "Butwal",
    "Kumaon", "Garhwal", "Sikkim",
    "Kangra", "Sirmur", "Morang", "Jumla", "Dehradun",
  ],
  CIVILIZATION_OTTOMANS: [ // VERIFY KEY — Ottoman names for conquered cities
    "Budin", "Temeşvar", "Uyvar", "Kanije", "Kandiye", "Cezayir-i Garb",
    "Trablusgarp", "Tunus", "Sevakin", "Belgrad", "Kefe", "Basra",
    "Selanik", "Üsküp", "Bosna-Saray", "Ağrıboz", "Kahire", "Bağdat",
  ],
  CIVILIZATION_PRUSSIA: [ // Brandenburg and German colonies
    "Groß Friedrichsburg", "Friedrich-Wilhelmshafen", "Finschhafen",
    "Herbertshöhe", "Lüderitzbucht", "Swakopmund", "Windhuk", "Bismarckburg",
    "Wilhelmstal", "Tsingtau", "Neu-Langenburg", "Kaiser-Wilhelmsland",
    "Stephansort", "Neupommern", "Neumecklenburg", "Karibib", "Keetmanshoop",
  ],
  CIVILIZATION_QAJAR: [ // VERIFY KEY — Qajar foundations and renamings
    "Soltanabad", "Bandar-e Naseri", "Mohammareh", "Naseriyeh",
    "Abbasabad", "Nasirabad", "Fathabad", "Ahmadabad", "Mozaffariyeh",
  ],
  CIVILIZATION_QING: [ // Xinjiang and Taiwan prefectures
    "Dihua", "Huiyuan", "Suiding", "Ningyuan", "Guangren", "Zhanyu",
    "Fengshan", "Zhuluo", "Changhua", "Danshui", "Hengchun", "Taibei Fu",
    "Huining", "Tacheng", "Taiwan Fu", "Gemalan", "Penghu",
  ],
  CIVILIZATION_RUSSIA: [ // Russian America and the Far East
    "Novo-Arkhangelsk", "Fort Ross", "Pavlovskaya Gavan", "Petropavlovsk",
    "Okhotsk", "Verny", "Vladivostok", "Novorossiysk", "Port Artur", "Dalny",
    "Novo-Aleksandrovsk", "Sevastopol",
    "Nikolayevsk", "Khabarovka", "Blagoveshchensk", "Krasnovodsk", "Port Petrovsk",
  ],
  CIVILIZATION_SIAM: [ // Siamese-held frontier towns
    "Phra Tabong", "Siem Reap", "Sri Sophon", "Nakhon Champasak",
    "Ubon Ratchathani", "Chiang Khan", "Mueang Sing", "Phrae", "Nan",
    "Saiburi", "Pattani", "Kalantan", "Luang Phrabang", "Wiang Chan",
  ],
};

// ------------------------------------------- Fallback "New ___" patterns
const PATTERN = {
  // ---------------------------------------------------------------- Antiquity
  CIVILIZATION_AKSUM:        "Haddis {city}",   // Ge'ez ḥaddis, "new"
  CIVILIZATION_ASSYRIA:      "Kar-{city}",      // VERIFY KEY — "quay/port of", as in Kar-Shalmaneser
  CIVILIZATION_BABYLON:      "Dur-{city}",      // VERIFY KEY — "fortress of", as in Dur-Kurigalzu
  CIVILIZATION_CARTHAGE:     "{city} Hadasht",  // VERIFY KEY — Punic "new", as in Qart-Hadasht
  CIVILIZATION_EGYPT:        null,
  CIVILIZATION_GAULS:        null,              // VERIFY KEY — "Novio-" only works compounded
  CIVILIZATION_GREECE:       "Nea {city}",      // Neapolis, Nea Smyrni
  CIVILIZATION_HAN:          "Xin {city}",      // 新, as in Xinye, Xinzheng
  CIVILIZATION_KHMER:        "{city} Thmei",    // Khmer "new", follows the noun
  CIVILIZATION_MAURYA:       "Nava {city}",     // Sanskrit, as in Navadvipa
  CIVILIZATION_MAYA:         null,
  CIVILIZATION_MISSISSIPPIAN: null,
  CIVILIZATION_PERSIA:       "{city}-kert",     // "built by", as in Dastgird (strictly Sasanian)
  CIVILIZATION_ROME:         "Nova {city}",     // Carthago Nova
  CIVILIZATION_TONGA:        "{city} Foʻou",    // VERIFY KEY — Tongan "new", follows the noun

  // -------------------------------------------------------------- Exploration
  CIVILIZATION_ABBASID:      "{city} al-Jadida",
  CIVILIZATION_BULGARIA:     "Nova {city}",     // VERIFY KEY — Nova Zagora
  CIVILIZATION_CHOLA:        "Pudu {city}",     // Tamil "new", as in Puducherry
  CIVILIZATION_DAI_VIET:     "Tân {city}",      // VERIFY KEY — Tân An, Tân Bình
  CIVILIZATION_ENGLAND:      "New {city}",      // VERIFY KEY
  CIVILIZATION_GORYEO:       "Sin {city}",      // VERIFY KEY — 新, as in Sinuiju
  CIVILIZATION_HAWAII:       "{city} Hou",      // Hawaiian "new", follows the noun
  CIVILIZATION_ICELAND:      "Nýja-{city}",     // VERIFY KEY — Nýja Ísland (New Iceland, Manitoba)
  CIVILIZATION_INCA:         "Musuq {city}",    // Quechua "new"
  CIVILIZATION_MAJAPAHIT:    "{city} Anyar",    // Javanese "new", follows the noun
  CIVILIZATION_MING:         "Xin {city}",
  CIVILIZATION_MONGOLIA:     "Shine {city}",    // Mongolian "new"
  CIVILIZATION_NORMAN:       "Nouvelle {city}",
  CIVILIZATION_PIRATE_REPUBLIC: "Port {city}",  // VERIFY KEY
  CIVILIZATION_SHAWNEE:      "Lower {city}",    // as in Lower Shawnee Town
  CIVILIZATION_SILLA:        "Sin {city}",      // VERIFY KEY
  CIVILIZATION_SONGHAI:      null,
  CIVILIZATION_SPAIN:        "Nueva {city}",

  // ------------------------------------------------------------------- Modern
  CIVILIZATION_AMERICA:      "New {city}",
  CIVILIZATION_BUGANDA:      null,
  CIVILIZATION_FRENCH_EMPIRE: "Nouvelle {city}",
  CIVILIZATION_GREAT_BRITAIN: "New {city}",     // VERIFY KEY
  CIVILIZATION_JOSEON:       "Sin {city}",      // VERIFY KEY
  CIVILIZATION_MEIJI:        "Shin-{city}",     // 新, as in Shinkyō
  CIVILIZATION_MEXICO:       "Nuevo {city}",    // Nuevo León, Nuevo Laredo
  CIVILIZATION_MUGHAL:       "{city}abad",      // Aurangabad, Jahanabad
  CIVILIZATION_NEPAL:        "Naya {city}",     // VERIFY KEY — Naya Bazar
  CIVILIZATION_OTTOMANS:     "Yeni {city}",     // VERIFY KEY — Yenişehir, Yeni Kale
  CIVILIZATION_PRUSSIA:      "Neu-{city}",      // Neuruppin, Neu-Langenburg
  CIVILIZATION_QAJAR:        "{city}-e Now",    // VERIFY KEY — Persian "new", as in Shahr-e Now
  CIVILIZATION_QING:         "Xin {city}",
  CIVILIZATION_RUSSIA:       "Novo-{city}",     // Novo-Arkhangelsk
  CIVILIZATION_SIAM:         "{city} Mai",      // Thai "new", as in Chiang Mai
};
const DEFAULT_PATTERN = "New {city}";          // for civs not listed above

// ----------------------------------------------- Chartered Company posts
// With the Chartered Company charter, colonies are named as the company's
// trading posts after homeland towns. That's what most company settlements
// were: the East India companies' "factories", the Hudson's Bay Company's
// houses and factories (York Factory, Cumberland House), French comptoirs,
// Hanseatic Kontore, Greek emporia (Emporion itself), the Norse kaupang.
// {city} = homeland town. A language's forms are taken in turn by town; the
// fort forms are kept, less often, for companies that did build forts (Fort
// William, Fort Orange, Fort Ross).
const POST = {
  english: { posts: ["{city} Factory", "{city} House"], fort: "Fort {city}" },
  french: { posts: ["Comptoir de {city}"], fort: "Fort-{city}" },
  spanish: { posts: ["Factoría de {city}", "Puesto de {city}"] },
  german: { posts: ["{city} Kontor", "Faktorei {city}"] },
  russian: { posts: ["Faktoriya {city}", "{city} Odinochka"], fort: "{city} Redut" },
  latin: { posts: ["Emporium {city}", "Forum {city}"] },
  greek: { posts: ["Emporion {city}"] },
  arabic: { posts: ["Funduq {city}", "Wakalat {city}"] },
  turkish: { posts: ["{city} Hanı", "{city} Kervansarayı"] },
  persian: { posts: ["Karvansara-ye {city}", "Bazar-e {city}"] },
  indic: { posts: ["{city}ganj", "{city} Mandi"] },
  chinese: { posts: ["{city} Hang", "{city} Shi"] },
  japanese: { posts: ["{city} Shōkan", "{city}-minato"] },
  korean: { posts: ["{city}po"] },
  norse: { posts: ["{city} Kaupang"] },
  tamil: { posts: ["{city}pattinam"] },
};
// The fort and castle forms used before: still recognised, so colonies named
// with them stay colonial names.
const FORT = {
  english: "Fort {city}", french: "Fort-{city}", spanish: "Presidio de {city}", german: "Fort {city}",
  russian: "{city} Ostrog", latin: "Castra {city}", greek: "Phrourion {city}",
  arabic: "Qal'at {city}", turkish: "{city} Kalesi", persian: "Dezh-e {city}", indic: "{city}garh",
  chinese: "{city} Bao", japanese: "{city}-jō", korean: "{city}-seong", norse: "{city}borg",
  tamil: "{city}kottai",
};
// Which language's forms each civ uses (civs not listed have no company posts
// and fall back to their curated list or "New ___" pattern).
const CIV_LANG = {
  CIVILIZATION_ROME: "latin", CIVILIZATION_GREECE: "greek", CIVILIZATION_PERSIA: "persian",
  CIVILIZATION_MAURYA: "indic", CIVILIZATION_HAN: "chinese", CIVILIZATION_SILLA: "korean",
  CIVILIZATION_ABBASID: "arabic", CIVILIZATION_CHOLA: "tamil", CIVILIZATION_ENGLAND: "english",
  CIVILIZATION_ICELAND: "norse", CIVILIZATION_MING: "chinese", CIVILIZATION_NORMAN: "french",
  CIVILIZATION_PIRATE_REPUBLIC: "english", CIVILIZATION_SPAIN: "spanish", CIVILIZATION_GORYEO: "korean",
  CIVILIZATION_AMERICA: "english", CIVILIZATION_FRENCH_EMPIRE: "french", CIVILIZATION_GREAT_BRITAIN: "english",
  CIVILIZATION_JOSEON: "korean", CIVILIZATION_MEIJI: "japanese", CIVILIZATION_MEXICO: "spanish",
  CIVILIZATION_MUGHAL: "persian", CIVILIZATION_NEPAL: "indic", CIVILIZATION_OTTOMANS: "turkish",
  CIVILIZATION_PRUSSIA: "german", CIVILIZATION_QAJAR: "persian", CIVILIZATION_QING: "chinese",
  CIVILIZATION_RUSSIA: "russian",
};

// --------------------------------------------------------------- Charters
// When your first settlement in the Distant Lands is founded, a charter for the
// new lands is drawn up. In the Age of Exploration that's the game's own event
// (data/charters.xml), with its bonuses; if the event isn't loaded, this
// script draws its own charter document instead (names only, no bonuses).
// The choice decides how later colonies are named, and is recorded in Book of
// Ages. The wording below is for that fallback document.
const CHARTERS = {
  crown: {
    name: "Crown Colony", seal: "By Royal Charter",
    text: "Governors will be appointed and royal standards raised. The colonies will be extensions of the realm, built to last.",
    naming: "Colonies take official names.",
  },
  company: {
    name: "Chartered Company", seal: "By Letters Patent",
    text: "The merchants will have their monopoly, and the treasury their money. Forts and factories will rise along every promising shore.",
    naming: "Colonies are named as the company's trading posts after homeland towns.",
  },
  free: {
    name: "Free Settlement", seal: "By Common Consent",
    text: "Let any family willing to make the crossing take land and govern themselves. They will name their new homes after the old ones.",
    naming: "Colonies are named after the homeland towns their settlers left.",
  },
};
const CHARTER_FORCE = null; // set to "crown", "company" or "free" to choose without the document

// In the Modern Age the colonies' future is decided: a second charter, again
// the game's own event (data/charters-modern.xml) with its bonuses, or this
// script's document if the event isn't loaded. It decides how colonies
// founded in the Modern Age are named (Dominion: after homeland towns, as
// settlers name them; Integration and Commonwealth: official names), and,
// with Named Regions, the title your colonies' lands carry on the map.
const MODERN_CHARTERS = {
  dominion: {
    name: "Dominion", seal: "By Act of the Realm",
    text: "Let the colonies govern themselves, bound to the crown by loyalty rather than by governors. They will stand on their own feet, and stand with us.",
    naming: "New colonies are named after homeland towns.",
  },
  integration: {
    name: "Integration", seal: "By Decree of Union",
    text: "The colonies will be colonies no longer, but provinces of the realm, with the same laws, the same roads and the same voice as the homeland.",
    naming: "New colonies take official names.",
  },
  commonwealth: {
    name: "Commonwealth", seal: "By Common Accord",
    text: "Let the lands across the sea become nations of their own, joined with us in a commonwealth of equals, trading and learning together.",
    naming: "New colonies take official names.",
  },
};
const MODERN_NAMING = { dominion: "free", integration: "crown", commonwealth: "crown" };
const MODERN_FORCE = null; // set to "dominion", "integration" or "commonwealth" to choose without the document

// ---------------------------------------------------------------- Helpers
const allCurated = Object.values(CURATED).flat();
const used = new Set();

// Every pattern as a regex, so a name we gave is never re-colonised (e.g. on
// reload) and Geographic Titles can tell a colonial name apart.
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Matched as whole words anywhere in the name, so a colonial name that
// Geographic Titles has since titled ("Puerto Nueva Sevilla") still counts.
const PATTERN_RES = [...Object.values(PATTERN), DEFAULT_PATTERN, ...Object.values(FORT), ...Object.values(POST).flatMap((p) => [...p.posts, p.fort])]
  .filter(Boolean)
  .map((t) => new RegExp("(^|[\\s-])" + escapeRe(t).replace("\\{city\\}", ".+") + "($|[\\s-])"));
const CURATED_RES = allCurated.map((n) => new RegExp("(^|[\\s-])" + escapeRe(n) + "($|[\\s-])"));
function isColonialName(name) {
  return allCurated.includes(name) || CURATED_RES.some((re) => re.test(name)) || PATTERN_RES.some((re) => re.test(name));
}

// Shared with Geographic Titles: settlement -> colonial name sent (null while
// deciding), so titles wait for the colonial rename instead of racing it.
const pending = (globalThis.tgColonialPending ??= new Map());
const keyOf = (cityID) => JSON.stringify(cityID);

// Each distinct message is logged at most 3 times, so a call that fails on
// every turn can never flood UI.log.
const logCounts = new Map();
function log(...a) {
  if (!DEBUG) return;
  const key = a.map(String).join(" ").replace(/\d+/g, "#");
  const n = (logCounts.get(key) ?? 0) + 1;
  if (logCounts.has(key) || logCounts.size < 2000) logCounts.set(key, n);   // known messages keep counting once the map is full
  // console.warn, not console.log: the game only writes warnings and errors to UI.log.
  if (n <= 3) console.warn(`${LOG} ${a.map(String).join(" ")}`);
  else if (n === 4) console.warn(`${LOG} (that message keeps repeating; further copies hidden)`);
}

function civTypeOf(player) {
  // VERIFY (minor): player.civilizationType is a hash in most builds.
  try {
    const row = GameInfo.Civilizations.lookup(player.civilizationType);
    return row ? row.CivilizationType : null;
  } catch (e) { log("civTypeOf failed", e); return null; }
}

/**
 * VERIFY: how the engine reports Distant Lands. Tries a few likely APIs and
 * logs which one worked; delete the losers once you know.
 */
function isDistantLands(player, loc) {
  try {
    if (typeof player.isDistantLands === "function") return !!player.isDistantLands(loc);
  } catch (e) { log("player.isDistantLands threw", e); }
  try {
    if (typeof GameplayMap.isDistantLands === "function")
      return !!GameplayMap.isDistantLands(loc.x, loc.y, player.id);
  } catch (e) { log("GameplayMap.isDistantLands threw", e); }
  // Last resort: different hemisphere from the capital.
  try {
    const cap = player.Cities?.getCapital();
    if (cap && typeof GameplayMap.getHemisphere === "function") {
      return GameplayMap.getHemisphere(loc.x) !== GameplayMap.getHemisphere(cap.location.x);
    }
  } catch (e) { log("hemisphere fallback threw", e); }
  log("No Distant Lands check available — skipping");
  return false;
}

// The homeland's settlements, by the names they were founded with: one given
// a title by Geographic Titles goes by its name before it ("Port-Roubaix" is
// Roubaix), and one titled before that mod remembered is left out.
function homeCityNames(player) {
  const names = [];
  const titles = globalThis.tgTitles;
  const civ = civTypeOf(player);
  try {
    for (const c of player.Cities.getCities()) {
      if (isDistantLands(player, c.location)) continue;
      let n = Locale.compose(c.name);
      if (titles?.landscaped?.(n)) continue;   // named for its land: not a name to carry overseas
      const orig = titles?.original?.(n);
      if (orig) n = orig;
      else if (titles?.looksTitled?.(n, civ)) continue;
      if (!names.includes(n)) names.push(n);
    }
  } catch (e) { log("homeCityNames failed", e); }
  return names;
}

function existingNames() {
  const s = new Set();
  try {
    for (const p of Players.getAlive()) {
      for (const c of p.Cities?.getCities() ?? []) s.add(Locale.compose(c.name));
    }
  } catch (e) { /* not fatal */ }
  return s;
}

// ------------------------------------------------------------ Charter state

let charter = null;

// A game's identity for storage: a fingerprint of the map (its size and the
// land and water at fixed sample points; terrain types are left out, as each
// age may number them differently) and your leader. It's the same every time
// the game is loaded, and through every age, unlike the seed the game reports
// (which can differ when a save is reloaded). Data stored under that seed by
// earlier versions is taken over the first time.
let fingerprintCache = null;
function gameFingerprint() {
  if (fingerprintCache) return fingerprintCache;
  try {
    const w = GameplayMap.getGridWidth(), h = GameplayMap.getGridHeight();
    if (!w || !h) return null;
    let hash = 2166136261 >>> 0;
    const mix = (v) => { const s = String(v); for (let i = 0; i < s.length; i++) { hash ^= s.charCodeAt(i); hash = Math.imul(hash, 16777619) >>> 0; } };
    mix(w); mix(h);
    for (let i = 0; i < 400; i++) {
      const x = (i * 7919 + 13) % w, y = (i * 104729 + 7) % h;
      mix(GameplayMap.isWater(x, y) ? 1 : 0);
    }
    try { mix(Players.get(GameContext.localPlayerID)?.leaderType); } catch (e) { /* map alone */ }
    fingerprintCache = "m" + hash.toString(36);
    return fingerprintCache;
  } catch (e) { return null; }
}
function seedKey(prefix) {
  try {
    const g = Configuration.getGame();
    const seed = g?.startSeed ?? g?.mapSeed ?? g?.gameSeed;
    return seed !== undefined && seed !== null ? `${prefix}:${seed}` : null;
  } catch (e) { return null; }
}
// ----------------------------------------------------------- Shared storage
// This section and the next are the same, word for word, in all four mods
// (copy changes across to keep them so), which is why a few helpers in them
// go unused in one mod or another.
// Civ VII's storage can only read back one entry (its reads ignore the key and
// return the first entry), so mods keep everything in a single shared entry,
// "modSettings", each in its own section. The mod-options helper many mods use
// wipes the whole store if it finds a second entry, so these mods never add
// one of their own.
const SHARED_KEY = "modSettings";
// Reading the shared entry means parsing all of its text, which can run to
// megabytes on a big map. The last parse is kept and reused for as long as the
// text in storage is unchanged (another mod writing changes it, and then it is
// read afresh), and dropped after a quiet spell so it doesn't sit in memory.
let cacheRaw = null, cacheObj = null, cacheTimer = null, cacheGen = 0;
// The four mods run side by side, so they share one reading of the entry too:
// once one has read it (or written it), the others use that reading for as
// long as the text in storage is the same, rather than each parsing it again,
// which on a store holding several long games is most of the work of a turn.
// A write that fails moves the generation on, so no mod goes on using a
// reading that was changed in memory but never saved.
const SHARED_CACHE = (globalThis.tgSharedCache ??= { raw: null, obj: null, gen: 0, timer: null });
function shareReading(raw, obj) {
  SHARED_CACHE.raw = raw; SHARED_CACHE.obj = obj;
  try {
    if (SHARED_CACHE.timer) clearTimeout(SHARED_CACHE.timer);
    SHARED_CACHE.timer = setTimeout(() => { SHARED_CACHE.timer = null; SHARED_CACHE.raw = null; SHARED_CACHE.obj = null; }, 30000);
  } catch (e) { /* none */ }
}
function spoilReadings() { SHARED_CACHE.raw = null; SHARED_CACHE.obj = null; SHARED_CACHE.gen++; }
// Nothing is ever written over a shared entry these mods can't read or don't
// understand (damaged text, or another mod's entry in another shape): saving
// it would replace other mods' settings, and every game's history, with a
// blank. storeBlocked is set while that's so, and saving waits until it
// isn't; storeUnreadable stays set for the session once the storage itself
// can't be read.
let storeBlocked = false, storeUnreadable = false;
function dropCache() { cacheRaw = null; cacheObj = null; }
function armCache() {
  try { if (cacheTimer) clearTimeout(cacheTimer); cacheTimer = setTimeout(() => { cacheTimer = null; dropCache(); }, 30000); } catch (e) { /* none */ }
}
// The shared entry's text: null when there's none yet, undefined when the
// storage can't be read at all.
function readRaw() {
  try { const v = localStorage.getItem(SHARED_KEY); return v === undefined ? null : v; }
  catch (e) { return undefined; }
}
function parseShared(raw) {
  try {
    const o = raw ? JSON.parse(raw) : null;
    return o && typeof o === "object" && !Array.isArray(o) ? o : null;
  } catch (e) { return null; }
}
// Shared settings are sections (objects); anything else (an old entry of
// ours, say) isn't the shared entry.
function isSections(o) { return !!o && !Object.values(o).some((v) => !v || typeof v !== "object"); }
function sharedAll() {
  const raw = readRaw();
  if (raw === undefined) {
    if (!storeUnreadable) log("Couldn't read the game's storage; nothing will be saved this session");
    storeUnreadable = true; storeBlocked = true;
    return {};
  }
  if (raw !== null && raw === cacheRaw && cacheObj && cacheGen === SHARED_CACHE.gen) { armCache(); return cacheObj; }
  if (raw !== null && raw === SHARED_CACHE.raw && SHARED_CACHE.obj) {
    storeBlocked = storeUnreadable;
    cacheRaw = raw; cacheObj = SHARED_CACHE.obj; cacheGen = SHARED_CACHE.gen; armCache();
    return cacheObj;
  }
  const o = raw === null || raw === "" ? {} : parseShared(raw);
  const ok = isSections(o);
  storeBlocked = storeUnreadable || !ok;
  if (!ok) log(`Left the shared settings entry alone: it isn't in a form these mods can read safely (${String(raw).length} characters), so saving is paused`);
  const all = ok ? o : {};
  cacheRaw = raw; cacheObj = all; cacheGen = SHARED_CACHE.gen; armCache();
  if (ok && raw !== null) shareReading(raw, all);
  return all;
}
// More than one entry: only the first can ever be read back, so keep the
// shared entry and clear the rest (the same tidy-up the common mod-options
// helper does), freeing the space old entries take. It only does so when the
// shared entry is plainly in good order, and puts back the very same text, so
// it can't wipe settings it doesn't understand.
const TIDY_OTHER_ENTRIES = true;
function tidyStorage() {
  if (!TIDY_OTHER_ENTRIES) return;
  let n = 0;
  try { n = localStorage.length; } catch (e) { return; }
  if (!(n > 1)) return;
  const raw = readRaw();
  if (!raw || !isSections(parseShared(raw))) { log(`Left storage alone: ${n} entries, and the shared one isn't something to tidy`); return; }
  try { localStorage.clear(); localStorage.setItem(SHARED_KEY, raw); }
  catch (e) { try { localStorage.setItem(SHARED_KEY, raw); } catch (e2) { /* nothing more to do */ } dropCache(); spoilReadings(); return; }
  dropCache(); spoilReadings();
  log(`Tidied storage: ${n} entries -> 1 (only one can be read back)`);
}
function sharedGet(section) { return sharedAll()[section] ?? null; }
// Throws if storage is full, or if the shared entry mustn't be written over.
function sharedPut(section, value) {
  const all = sharedAll();
  if (storeBlocked) throw new Error("the shared settings entry can't be read safely; not writing over it");
  all[section] = value;
  let raw;
  try { raw = JSON.stringify(all); localStorage.setItem(SHARED_KEY, raw); }
  catch (e) { dropCache(); spoilReadings(); throw e; }   // what we changed in memory never reached storage
  cacheRaw = raw; cacheObj = all; cacheGen = SHARED_CACHE.gen; armCache();
  shareReading(raw, all);
}
// This game's data in a section, keeping only the `keep` most recently played
// games. If storage is full, Book of Ages frees room and it tries again.
function getGame(section, id) { return sharedGet(section)?.games?.[id] ?? null; }
function putGame(section, id, data, keep, who) {
  const health = (globalThis.tgSaveHealth ??= {});
  for (let tries = 0; tries < 6; tries++) {
    const sec = sharedGet(section) ?? {};
    if (storeBlocked) break;
    sec.games ??= {}; sec.played ??= {};
    sec.games[id] = data; sec.played[id] = Date.now();
    for (const old of Object.keys(sec.games).sort((a, b) => (sec.played[b] ?? 0) - (sec.played[a] ?? 0)).slice(keep)) {
      if (old !== id) { delete sec.games[old]; delete sec.played[old]; }
    }
    try { sharedPut(section, sec); health[who] = "ok"; return true; }
    catch (e) {
      if (storeBlocked) break;
      let freed = false;
      try { freed = !!globalThis.tgChronicle?.makeRoom?.(); } catch (e2) { /* none */ }
      if (!freed) break;
    }
  }
  health[who] = storeBlocked ? "blocked" : "failed";
  log(storeBlocked ? "Couldn't save: the game's storage can't be read safely, so it's left untouched" : "Couldn't save: storage is full");
  return false;
}
// ------------------------------------------------------------ Settings page
// Each mod lists the settings it offers in globalThis.tgSettingsRegistry, and
// the Book of Ages panel shows them all (Tools, then Settings). A choice is
// kept in the shared entry's "tg-settings" section, a part for each mod, and
// applied each time the game loads; only choices that differ from the
// default are kept. (This section is the same in each mod.)
// An item: { key, label, type: "bool" | "number" | "choice", get(), set(v),
//   min, max, step (numbers), choices: [[value, label], ...] (choices),
//   note (optional), later: true if it only takes effect on the next load }.
const SETTINGS_SECTION = "tg-settings";
function settingOk(item, v) {
  if (item.type === "bool") return typeof v === "boolean";
  if (item.type === "number") return typeof v === "number" && Number.isFinite(v) && v >= item.min && v <= item.max;
  if (item.type === "choice") return (item.choices ?? []).some(([c]) => c === v);
  return false;
}
function offerSettings(id, title, items) {
  let stored = {};
  try { stored = sharedGet(SETTINGS_SECTION)?.[id] ?? {}; } catch (e) { stored = {}; }
  if (!stored || typeof stored !== "object") stored = {};
  for (const item of items) {
    try { item.def = item.get(); } catch (e) { item.def = undefined; }
    if (Object.prototype.hasOwnProperty.call(stored, item.key) && settingOk(item, stored[item.key])) {
      try { item.set(stored[item.key]); } catch (e) { /* keeps its default */ }
    }
  }
  const save = (key, value) => {
    const sec = sharedGet(SETTINGS_SECTION) ?? {};
    const mine = { ...(sec[id] && typeof sec[id] === "object" ? sec[id] : {}) };
    if (value === undefined) delete mine[key]; else mine[key] = value;
    sec[id] = mine;
    sharedPut(SETTINGS_SECTION, sec);
  };
  (globalThis.tgSettingsRegistry ??= {})[id] = {
    title, items,
    // Applies a new value now and keeps it; false if it couldn't be kept
    // (it still applies for this session).
    change(key, value) {
      const item = items.find((i) => i.key === key);
      if (!item || !settingOk(item, value)) return false;
      try { item.set(value); } catch (e) { return false; }
      try { save(key, value === item.def ? undefined : value); return true; } catch (e) { return false; }
    },
  };
}
// Keyboard shortcuts, listed on the Book of Ages key card: a function
// giving [{ keys: "Ctrl+L", what: "..." }], so it follows the settings.
function offerHotkeys(id, list) { (globalThis.tgHotkeys ??= {})[id] = list; }
const keyLabel = (code) => (code ? `Ctrl+${String(code).replace(/^Key|^Digit/, "")}` : null);
// Multiplayer: each player runs these mods on their own computer, in the same
// game. Anything sent to the game (a rename, say) then goes out from every
// computer at once, so in multiplayer the mods only ever send commands for the
// local player's own things, and leave other players' (and the AI's) alone;
// what's only shown or kept (labels, banners, the history) stays on each
// computer as before. Decided once a session: a game doesn't change kind.
let multiplayerCache = null;
function isMultiplayer() {
  if (multiplayerCache !== null) return multiplayerCache;
  let mp = false;
  try {
    const g = Configuration.getGame();
    const flag = (k) => { const v = g?.[k]; return typeof v === "function" ? !!v.call(g) : !!v; };
    mp = flag("isAnyMultiplayer") || flag("isNetworkMultiplayer") || flag("isHotseat");
  } catch (e) { /* below */ }
  // Failing that, more than one human in the game.
  if (!mp) {
    try { mp = Players.getAlive().filter((p) => p.isHuman === true).length > 1; } catch (e) { /* single-player */ }
  }
  try { if (typeof Game !== "undefined" && Game.turn !== undefined) multiplayerCache = mp; } catch (e) { /* ask again */ }
  return mp;
}

// ------------------------------------------------------- Across the ages
// Each age the game reloads its rules and starts its turn count again. A
// game's records are kept under an id taken from the map's land and water and
// your leader, which stay the same; records from before (under an earlier id,
// or begun afresh at an age by an earlier version) are recognised by the
// settlements in them, where they stand and what they're called, and joined
// into one, oldest first. Every mod notes what it has carried over, so the
// others follow even without settlements of their own to compare.
const AGE_RANK = { AGE_ANTIQUITY: 0, AGE_EXPLORATION: 1, AGE_MODERN: 2 };
function rankOf(ageType) { return AGE_RANK[ageType] ?? 0; }
function ageRank() {
  try {
    const row = GameInfo.Ages.lookup(Game.age);
    if (row && AGE_RANK[row.AgeType] !== undefined) return AGE_RANK[row.AgeType];
    if (typeof row?.ChronologyIndex === "number") return row.ChronologyIndex;
  } catch (e) { /* unknown */ }
  return 0;
}
// A point in the game's timeline (the turn count starts again each age).
function tickNow() {
  let t = 0;
  try { t = Number(Game.turn) || 0; } catch (e) { /* none */ }
  return ageRank() * 1000 + t;
}
function settlementSpots() {
  const here = new Map();
  try {
    for (const p of Players.getAlive()) for (const c of p.Cities.getCities()) {
      let name = "";
      try { name = Locale.compose(c.name); } catch (e) { name = String(c.name ?? ""); }
      here.set(`${c.location.x},${c.location.y}`, name);
    }
  } catch (e) { /* none */ }
  return here;
}
function findGame(section, id, spotsOf, join) {
  let sec = null;
  try { sec = sharedGet(section); } catch (e) { return null; }
  if (!sec?.games) return null;
  if (sec.games[id]) return sec.games[id];
  let aliases = {};
  try { aliases = sharedGet("tg-ids")?.aliases ?? {}; } catch (e) { /* none */ }
  const here = settlementSpots();
  const alike = (a, b) => {
    a = String(a ?? "").toLowerCase(); b = String(b ?? "").toLowerCase();
    return !!a && !!b && (a === b || a.includes(b) || b.includes(a));
  };
  const fits = (rec) => {
    if (!spotsOf || here.size === 0) return false;
    let at = 0, named = 0;
    try {
      for (const [k, name] of spotsOf(rec)) { if (!here.has(k)) continue; at++; if (alike(here.get(k), name)) named++; }
    } catch (e) { return false; }
    return at >= Math.min(3, here.size) && named >= Math.min(2, here.size);
  };
  // The very start of a game is never matched to another (a restart on the
  // same map would look alike).
  let early = false;
  try { early = ageRank() === 0 && (Number(Game.turn) || 0) <= 5; } catch (e) { /* no */ }
  const from = Object.keys(sec.games).filter((k) => k !== id && (aliases[k] === id || (!early && fits(sec.games[k]))));
  if (!from.length) return null;
  from.sort((a, b) => (sec.played?.[a] ?? 0) - (sec.played?.[b] ?? 0));
  let rec = sec.games[from[0]];
  for (const k of from.slice(1)) {
    try { rec = join ? join(rec, sec.games[k]) : sec.games[k]; } catch (e) { rec = sec.games[k]; }
  }
  for (const k of from) { delete sec.games[k]; if (sec.played) delete sec.played[k]; }
  sec.games[id] = rec;
  (sec.played ??= {})[id] = Date.now();
  try { sharedPut(section, sec); } catch (e) { /* saved with the next save */ }
  try {
    const ids = sharedGet("tg-ids") ?? {};
    ids.aliases ??= {};
    for (const k of from) ids.aliases[k] = id;
    const keys = Object.keys(ids.aliases);
    for (const k of keys.slice(0, Math.max(0, keys.length - 30))) delete ids.aliases[k];
    sharedPut("tg-ids", ids);
  } catch (e) { /* none */ }
  log(`Carried this game's records over from ${from.length} earlier record${from.length > 1 ? "s" : ""} (a new age, or an update)`);
  return rec;
}
// The game's id: the map fingerprint, or the reported seed if that fails.
function gameId() {
  const fp = gameFingerprint();
  if (fp) return fp;
  const k = seedKey("g");
  return k ? k.slice(2) : null;
}

function gameKey() {
  return gameId();
}

// The charter chosen in each game (shared storage section "tg-colonial").
function saveCharter(c) {
  const key = gameKey();
  if (!key) { log("No game id found; charter kept for this session only"); return; }
  try {
    const sec = sharedGet("tg-colonial") ?? {};
    sec.charters = { ...(sec.charters ?? {}), [key]: c };
    sharedPut("tg-colonial", sec);
  } catch (e) { log("Couldn't save the charter", e?.message ?? e); }
}

function loadCharter() {
  const key = gameKey();
  if (!key) return null;
  try {
    const sec = sharedGet("tg-colonial") ?? {};
    let c = sec.charters?.[key];
    if (!c) {
      // Chosen in an earlier age (or before an update): follow the other
      // mods' note of this game's earlier ids.
      const aliases = sharedGet("tg-ids")?.aliases ?? {};
      const old = Object.keys(sec.charters ?? {}).find((k) => aliases[k] === key);
      if (old) { c = sec.charters[old]; saveCharter(c); }
    }
    return c in CHARTERS ? c : null;
  } catch (e) { return null; }
}

// The Modern Age's charter, kept beside the first (section "tg-colonial", "modern").
let modernCharter = null;
function saveModern(c) {
  const key = gameKey();
  if (!key) { log("No game id found; the Modern charter is kept for this session only"); return; }
  try {
    const sec = sharedGet("tg-colonial") ?? {};
    sec.modern = { ...(sec.modern ?? {}), [key]: c };
    sharedPut("tg-colonial", sec);
  } catch (e) { log("Couldn't save the Modern charter", e?.message ?? e); }
}
function getModern() {
  if (MODERN_FORCE) return MODERN_FORCE;
  if (modernCharter) return modernCharter;
  const key = gameKey();
  if (!key) return null;
  try {
    const sec = sharedGet("tg-colonial") ?? {};
    let c = sec.modern?.[key];
    if (!c) {
      const aliases = sharedGet("tg-ids")?.aliases ?? {};
      const old = Object.keys(sec.modern ?? {}).find((k) => aliases[k] === key);
      if (old) { c = sec.modern[old]; saveModern(c); }
    }
    if (c in MODERN_CHARTERS) modernCharter = c;
  } catch (e) { /* none yet */ }
  return modernCharter;
}
const inModernAge = () => { try { return GameInfo.Ages.lookup(Game.age)?.AgeType === "AGE_MODERN"; } catch (e) { return false; } };
// How colonies are named now: by the Modern charter in the Modern Age, once
// chosen; otherwise by the first.
function namingCharter(player) {
  const m = inModernAge() && (player?.id === undefined || player.id === GameContext.localPlayerID) ? getModern() : null;
  return m ? MODERN_NAMING[m] : getCharter(player);
}

function getCharter(player) {
  if (player?.id !== undefined && player.id !== GameContext.localPlayerID) return null;   // charters are yours alone
  if (CHARTER_FORCE) return CHARTER_FORCE;
  if (charter) return charter;
  const found = loadCharter();
  if (found) { charter = found; log("Charter:", found); }
  return charter;
}

// The charter is the game's own event (data/charters.xml), with its bonuses;
// the choice is read from the button you press in it.
const CHARTER_LOC = { crown: "LOC_TG_CHARTER_CROWN_NAME", company: "LOC_TG_CHARTER_COMPANY_NAME", free: "LOC_TG_CHARTER_FREE_NAME" };
// True when the game's own charter event is loaded (Age of Exploration). If
// the game's tables can't be read from here, the event's text being present
// stands in for it. Only if the event is missing does this script show its
// own charter document instead, so the two never both appear.
function nativeCharter() {
  try {
    const t = GameInfo.NarrativeStories;
    if (t && typeof t.lookup === "function") return !!t.lookup("NARRATIVE_TG_CHARTER");
  } catch (e) { /* can't read it */ }
  // The event's text is loaded in every age, but the event only in the Age of
  // Exploration, so the text alone only counts in that age.
  try {
    if (GameInfo.Ages.lookup(Game.age)?.AgeType !== "AGE_EXPLORATION") return false;
    const t = Locale.compose(CHARTER_LOC.crown);
    return !!t && t !== CHARTER_LOC.crown;
  } catch (e) { return false; }
}
const MODERN_LOC = { dominion: "LOC_TG_MCHARTER_DOMINION_NAME", integration: "LOC_TG_MCHARTER_INTEGRATION_NAME", commonwealth: "LOC_TG_MCHARTER_COMMONWEALTH_NAME" };
function nativeModern() {
  try {
    const t = GameInfo.NarrativeStories;
    if (t && typeof t.lookup === "function") return !!t.lookup("NARRATIVE_TG_MCHARTER");
  } catch (e) { /* can't read it */ }
  try {
    if (!inModernAge()) return false;
    const t = Locale.compose(MODERN_LOC.dominion);
    return !!t && t !== MODERN_LOC.dominion;
  } catch (e) { return false; }
}
function hasColony(player) {
  try { return player.Cities.getCities().some((c) => !c.isCapital && isDistantLands(player, c.location)); }
  catch (e) { return false; }
}
// The choice is read from the button pressed in the event: the button whose
// own text is one choice's name (never a block holding several), inside the
// event's window (which shows its title or story), or starting with that
// name. It only counts while no charter has been chosen in this game (the
// saved one is looked up first, so a later click can never replace it) and
// once you have a colony, which is when the event appears.
function watchButtons(spec) {
  const labels = {}, marks = [];
  for (const [c, loc] of Object.entries(spec.locs)) {
    try { labels[c] = Locale.compose(loc); } catch (e) { /* skip */ }
  }
  for (const loc of spec.marks) {
    try {
      const t = Locale.compose(loc);
      if (t && t !== loc) marks.push(t.slice(0, 40));
    } catch (e) { /* skip */ }
  }
  // A charter already chosen in this game (saved before a reload) is known
  // from the start, so clicks cost nothing once it is.
  try { spec.chosen(); } catch (e) { /* looked up later */ }
  const onPress = (e) => {
    if (spec.chosen()) return;   // chosen: nothing more to watch for
    let el = e.target, hit = null, own = false, inEvent = false;
    for (let i = 0; el && i < 30; i++, el = el.parentElement) {
      const text = (el.textContent ?? "").trim();
      if (!text) continue;
      if (!hit) {
        if (text.length > 400) continue;
        const found = Object.entries(labels).filter(([, label]) => label && text.includes(label));
        if (found.length > 1) return;        // a block of several choices, not one of them
        if (found.length === 1) { hit = found[0][0]; own = text.startsWith(found[0][1]); }
        continue;
      }
      if (marks.some((m) => text.includes(m))) { inEvent = true; break; }
    }
    if (!hit) return;
    if (!(inEvent || own)) { log(`Click on text naming the ${hit} charter, outside the event: ignored`); return; }
    try {
      const player = Players.get(GameContext.localPlayerID);
      if (!player || spec.chosen() || !hasColony(player)) return;
    } catch (err) { return; }
    setTimeout(() => spec.choose(hit), 1500);
  };
  try {
    document.addEventListener("click", onPress, true);
    document.addEventListener("action-activate", onPress, true); // the game's buttons
  } catch (e) { log("Could not watch for charter buttons", e?.message ?? e); }
}
function watchCharterButtons() {
  watchButtons({ locs: CHARTER_LOC, marks: ["LOC_TG_CHARTER_STORYTITLE", "LOC_TG_CHARTER_NAME", "LOC_TG_CHARTER_COMPLETION"],
    chosen: () => !!(CHARTER_FORCE || charter || getCharter(Players.get(GameContext.localPlayerID))), choose: (hit) => chooseCharter(hit) });
}
function watchModernButtons() {
  watchButtons({ locs: MODERN_LOC, marks: ["LOC_TG_MCHARTER_STORYTITLE", "LOC_TG_MCHARTER_NAME", "LOC_TG_MCHARTER_COMPLETION"],
    chosen: () => !!getModern(), choose: (hit) => chooseModern(hit) });
}

// The charter document. It waits on screen until a choice is made ("Decide
// later" puts it away until next turn). Each choice shows the name your next
// colony would take under it.
// ------------------------------------------------- Letters a font can't draw
// The game's fonts draw ordinary accented letters (é, ô, Đ, ā) but not every
// letter some languages need: Vietnamese letters with two marks (ể, ậ), the
// Hawaiian ʻokina. Before text goes on screen, each such letter is checked
// against the font it will be drawn in, and one the font can't draw is shown
// as the nearest letter it can ("Biển" as "Biên", ʻ as ‘). Names themselves
// are kept as they are: only what's drawn changes. (This section is the same
// in each of these mods.)
const GLYPH_FALLBACK_SRC = "Ḁ=A|ḁ=a|Ḃ=B|ḃ=b|Ḅ=B|ḅ=b|Ḇ=B|ḇ=b|Ḉ=Ç,C|ḉ=ç,c|Ḋ=D|ḋ=d|Ḍ=D|ḍ=d|Ḏ=D|ḏ=d|Ḑ=D|ḑ=d|Ḓ=D|ḓ=d|Ḕ=Ē,E|ḕ=ē,e|Ḗ=Ē,E|ḗ=ē,e|Ḙ=E|ḙ=e|Ḛ=E|ḛ=e|Ḝ=E|ḝ=e|Ḟ=F|ḟ=f|Ḡ=G|ḡ=g|Ḣ=H|ḣ=h|Ḥ=H|ḥ=h|Ḧ=H|ḧ=h|Ḩ=H|ḩ=h|Ḫ=H|ḫ=h|Ḭ=I|ḭ=i|Ḯ=Ï,I|ḯ=ï,i|Ḱ=K|ḱ=k|Ḳ=K|ḳ=k|Ḵ=K|ḵ=k|Ḷ=L|ḷ=l|Ḹ=L|ḹ=l|Ḻ=L|ḻ=l|Ḽ=L|ḽ=l|Ḿ=M|ḿ=m|Ṁ=M|ṁ=m|Ṃ=M|ṃ=m|Ṅ=N|ṅ=n|Ṇ=N|ṇ=n|Ṉ=N|ṉ=n|Ṋ=N|ṋ=n|Ṍ=O|ṍ=o|Ṏ=Ö,O|ṏ=ö,o|Ṑ=Ō,O|ṑ=ō,o|Ṓ=Ō,O|ṓ=ō,o|Ṕ=P|ṕ=p|Ṗ=P|ṗ=p|Ṙ=R|ṙ=r|Ṛ=R|ṛ=r|Ṝ=R|ṝ=r|Ṟ=R|ṟ=r|Ṡ=S|ṡ=s|Ṣ=S|ṣ=s|Ṥ=S|ṥ=s|Ṧ=Š,S|ṧ=š,s|Ṩ=S|ṩ=s|Ṫ=T|ṫ=t|Ṭ=T|ṭ=t|Ṯ=T|ṯ=t|Ṱ=T|ṱ=t|Ṳ=U|ṳ=u|Ṵ=U|ṵ=u|Ṷ=U|ṷ=u|Ṹ=U|ṹ=u|Ṻ=U|ṻ=u|Ṽ=V|ṽ=v|Ṿ=V|ṿ=v|Ẁ=W|ẁ=w|Ẃ=W|ẃ=w|Ẅ=W|ẅ=w|Ẇ=W|ẇ=w|Ẉ=W|ẉ=w|Ẋ=X|ẋ=x|Ẍ=X|ẍ=x|Ẏ=Y|ẏ=y|Ẑ=Z|ẑ=z|Ẓ=Z|ẓ=z|Ẕ=Z|ẕ=z|ẖ=h|ẗ=t|ẘ=w|ẙ=y|ẛ=ſ|Ạ=A|ạ=a|Ả=A|ả=a|Ấ=Â,A|ấ=â,a|Ầ=Â,A|ầ=â,a|Ẩ=Â,A|ẩ=â,a|Ẫ=Â,A|ẫ=â,a|Ậ=Â,A|ậ=â,a|Ắ=Ă,A|ắ=ă,a|Ằ=Ă,A|ằ=ă,a|Ẳ=Ă,A|ẳ=ă,a|Ẵ=Ă,A|ẵ=ă,a|Ặ=Ă,A|ặ=ă,a|Ẹ=E|ẹ=e|Ẻ=E|ẻ=e|Ẽ=E|ẽ=e|Ế=Ê,E|ế=ê,e|Ề=Ê,E|ề=ê,e|Ể=Ê,E|ể=ê,e|Ễ=Ê,E|ễ=ê,e|Ệ=Ê,E|ệ=ê,e|Ỉ=I|ỉ=i|Ị=I|ị=i|Ọ=O|ọ=o|Ỏ=O|ỏ=o|Ố=Ô,O|ố=ô,o|Ồ=Ô,O|ồ=ô,o|Ổ=Ô,O|ổ=ô,o|Ỗ=Ô,O|ỗ=ô,o|Ộ=Ô,O|ộ=ô,o|Ớ=Ơ,O|ớ=ơ,o|Ờ=Ơ,O|ờ=ơ,o|Ở=Ơ,O|ở=ơ,o|Ỡ=Ơ,O|ỡ=ơ,o|Ợ=Ơ,O|ợ=ơ,o|Ụ=U|ụ=u|Ủ=U|ủ=u|Ứ=Ư,U|ứ=ư,u|Ừ=Ư,U|ừ=ư,u|Ử=Ư,U|ử=ư,u|Ữ=Ư,U|ữ=ư,u|Ự=Ư,U|ự=ư,u|Ỳ=Y|ỳ=y|Ỵ=Y|ỵ=y|Ỷ=Y|ỷ=y|Ỹ=Y|ỹ=y|Ơ=O|ơ=o|Ư=U|ư=u|ʻ=‘,'|ʼ=’,'|→=->";
const GLYPH_FALLBACK = new Map(GLYPH_FALLBACK_SRC.split("|").map((e) => { const i = e.indexOf("="); return [e.slice(0, i), e.slice(i + 1).split(",")]; }));
const GLYPH_TEST = /[ƠơƯưʻʼḀ-ỿ→]/;
const glyphCache = new Map();   // font -> Map(letter -> drawable)
let glyphProbe = null;
function glyphWidth(text, font) {
  if (!glyphProbe) {
    glyphProbe = document.createElement("span");
    Object.assign(glyphProbe.style, { position: "absolute", left: "-10000px", top: "-10000px", whiteSpace: "nowrap",
      fontSize: "40px", opacity: "0", pointerEvents: "none" });
    document.body.appendChild(glyphProbe);
  }
  glyphProbe.style.fontFamily = font;
  glyphProbe.textContent = text;
  return glyphProbe.getBoundingClientRect().width;
}
// Whether a font draws a letter. One it lacks is drawn as the same "missing"
// box (or nothing) as a code no font has, so it measures the same. If nothing
// can be measured, the letter counts as missing (and is asked again later).
function hasGlyph(ch, font) {
  let known = glyphCache.get(font);
  if (!known) glyphCache.set(font, (known = new Map()));
  if (known.has(ch)) return known.get(ch);
  let ok = false, sure = false;
  try {
    if (glyphWidth("MMM", font) > 0) {
      const w = glyphWidth(ch + ch + ch, font);
      const none = [glyphWidth("͸͸͸", font), glyphWidth("", font)];
      ok = w > 0 && none.every((b) => Math.abs(w - b) > 0.5);
      sure = true;
    }
  } catch (e) { /* can't measure yet */ }
  if (sure) known.set(ch, ok);
  return ok;
}
// Text as it can be drawn in `font`.
function glyphSafe(text, font) {
  const s = String(text ?? "");
  if (!GLYPH_TEST.test(s)) return s;
  const f = font || "BodyFont, serif";
  let out = "";
  for (const ch of s) {
    const alts = GLYPH_FALLBACK.get(ch);
    if (!alts || hasGlyph(ch, f)) { out += ch; continue; }
    // Fallbacks among ordinary accented letters (up to U+017F: é, ô, Đ, ā)
    // are taken as drawable; the game's fonts all have those.
    out += alts.find((a) => [...a].every((c) => c.charCodeAt(0) <= 0x17F || hasGlyph(c, f))) ?? alts[alts.length - 1];
  }
  return out;
}

let charterEl = null;
function offerCharter() {
  if (inModernAge()) { offerModernCharter(); return; }   // the Modern Age has its own question
  if (charterEl || nativeCharter()) return;   // the game's own event does it
  const player = Players.get(GameContext.localPlayerID);
  if (!player || getCharter(player)) return;   // already chosen (and saved) in this game
  const colonies = player.Cities.getCities().filter((c) => !c.isCapital && isDistantLands(player, c.location));
  if (!colonies.length) return;
  const colony = Locale.compose(colonies[0].name);
  charterDocument({
    title: "A CHARTER FOR THE NEW LANDS",
    intro: `Word has come back across the ocean: ${colony} stands in the distant lands. Before more ships sail, the court must decide under whose authority they go.`,
    choices: CHARTERS,
    preview: (c) => {
      const was = charter;
      try { charter = c; return pickName(player); } catch (e) { return null; }
      finally { charter = was; }   // only a preview: never left set as if chosen
    },
    choose: (c) => chooseCharter(c, colony),
  });
}
// The Modern Age's charter document, if the game's own event isn't loaded.
function offerModernCharter() {
  if (charterEl || nativeModern() || getModern()) return;
  const player = Players.get(GameContext.localPlayerID);
  if (!player || !hasColony(player)) return;
  const lands = colonialLands();
  charterDocument({
    title: "THE FUTURE OF THE COLONIES",
    intro: `A new age has come, and ${lands ?? "the colonies across the sea"} ${lands && !/ and /.test(lands) ? "has" : "have"} grown past the charters that founded ${lands && !/ and /.test(lands) ? "it" : "them"}. How will ${lands && !/ and /.test(lands) ? "it" : "they"} stand with the realm from now on?`,
    choices: MODERN_CHARTERS,
    preview: (c) => {
      const was = modernCharter;
      try { modernCharter = c; return pickName(player); } catch (e) { return null; }
      finally { modernCharter = was; }
    },
    choose: (c) => chooseModern(c),
  });
}
// Your colonies' lands as Named Regions calls them ("New England"), if it's installed.
function colonialLands() {
  try {
    const me = GameContext.localPlayerID;
    const names = (globalThis.tgRegions?.labels?.() ?? []).filter((l) => l.kind === "continent" && l.colonialOf === me).map((l) => l.name);
    if (!names.length) return null;
    return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  } catch (e) { return null; }
}
function charterDocument(spec) {
  const ink = "#2a1c0c";
  const div = (style, text) => { const d = document.createElement("div"); Object.assign(d.style, style); if (text !== undefined) d.textContent = glyphSafe(text, style?.fontFamily); return d; };
  charterEl = div({ position: "fixed", left: "50%", top: "12%", width: "38rem", transform: "translateX(-50%)", zIndex: "100002",
    backgroundColor: "rgba(236,222,188,0.98)", border: `0.15rem double ${ink}`, boxShadow: "0 0 0 0.3rem rgba(236,222,188,0.98), 0 0 0 0.42rem rgba(42,28,12,0.9), 0 0.6rem 2rem rgba(0,0,0,0.6)",
    padding: "1.1rem 1.5rem", color: ink, pointerEvents: "auto", textAlign: "center" });
  charterEl.appendChild(div({ fontFamily: "TitleFont, serif", fontSize: "1.45rem", letterSpacing: "0.18em" }, spec.title));
  charterEl.appendChild(div({ width: "60%", height: "0.08rem", backgroundColor: ink, opacity: "0.6", margin: "0.5rem auto" }));
  charterEl.appendChild(div({ fontSize: "0.95rem", lineHeight: "1.4", marginBottom: "0.8rem" }, spec.intro));
  const cards = [];
  for (const [c, info] of Object.entries(spec.choices)) {
    const card = div({ border: "0.06rem solid rgba(42,28,12,0.55)", borderRadius: "0.2rem", padding: "0.55rem 0.8rem", marginTop: "0.45rem",
      cursor: "pointer", textAlign: "left", backgroundColor: "rgba(250,240,214,0.55)" });
    card.appendChild(div({ fontFamily: "TitleFont, serif", fontSize: "1.05rem", letterSpacing: "0.08em" }, `${info.name.toUpperCase()} \u00b7 ${info.seal}`));
    card.appendChild(div({ fontSize: "0.85rem", lineHeight: "1.35", marginTop: "0.2rem" }, info.text));
    let next = null;
    try { next = spec.preview(c); } catch (e) { /* no preview */ }
    card.appendChild(div({ fontSize: "0.8rem", opacity: "0.8", marginTop: "0.25rem" }, `${info.naming}${next ? ` Next colony: ${next}.` : ""}`));
    const choose = () => { closeCharter(); spec.choose(c); };
    card.addEventListener("mouseenter", () => highlight(cards.indexOf(entry)));
    card.addEventListener("click", (e) => { e.stopPropagation?.(); choose(); });
    const entry = { el: card, choose };
    cards.push(entry);
    charterEl.appendChild(card);
  }
  const later = div({ fontSize: "0.8rem", opacity: "0.7", marginTop: "0.7rem", cursor: "pointer" }, "Decide later (Esc)");
  later.addEventListener("click", (e) => { e.stopPropagation?.(); closeCharter(); });
  charterEl.appendChild(later);
  charterEl.appendChild(div({ fontSize: "0.72rem", opacity: "0.55", marginTop: "0.3rem" },
    "Keyboard: arrow keys or 1-3 to pick, Enter to choose. Controller: bumpers to pick, A to choose, B for later."));
  // One choice is always highlighted, for the keyboard and the controller.
  let at = 0;
  function highlight(i) {
    at = (i + cards.length) % cards.length;
    cards.forEach((k, j) => { k.el.style.backgroundColor = j === at ? "rgba(214,186,128,0.6)" : "rgba(250,240,214,0.55)"; });
  }
  highlight(0);
  const stop = (e) => { e.stopPropagation?.(); e.stopImmediatePropagation?.(); e.preventDefault?.(); };
  const onKey = (e) => {
    if (!charterEl || e.__tgCharter) return;
    e.__tgCharter = true;
    const k = e.key || "", code = e.code || "";
    if (k === "Escape" || code === "Escape") { stop(e); closeCharter(); }
    else if (k === "ArrowUp" || k === "ArrowLeft") { stop(e); highlight(at - 1); }
    else if (k === "ArrowDown" || k === "ArrowRight" || k === "Tab") { stop(e); highlight(at + 1); }
    else if (k === "Enter" || k === " " || code === "NumpadEnter") { stop(e); cards[at].choose(); }
    else if (/^[1-9]$/.test(k) && Number(k) <= cards.length) { stop(e); highlight(Number(k) - 1); cards[at].choose(); }
  };
  // The controller, through the game's own input names.
  const onInput = (e) => {
    const d = e.detail;
    if (!charterEl || !d?.name) return;
    const done = typeof InputActionStatuses === "undefined" || d.status === InputActionStatuses.FINISH;
    if (d.name === "cancel" || d.name === "keyboard-escape" || d.name === "sys-menu") { stop(e); if (done) closeCharter(); }
    else if (d.name === "accept") { stop(e); if (done) cards[at].choose(); }
    else if (d.name === "nav-next" || d.name === "nav-down" || d.name === "nav-right") { stop(e); if (done) highlight(at + 1); }
    else if (d.name === "nav-previous" || d.name === "nav-up" || d.name === "nav-left") { stop(e); if (done) highlight(at - 1); }
  };
  charterInput = [onKey, onInput];
  try {
    window.addEventListener("keydown", onKey, true); document.addEventListener("keydown", onKey, true);
    window.addEventListener("engine-input", onInput, true);
  } catch (e) { log("Charter keys couldn't be watched", e?.message ?? e); }
  document.body.appendChild(charterEl);
  log("Charter document shown");
}
let charterInput = null;
function closeCharter() {
  charterEl?.parentElement?.removeChild(charterEl);
  charterEl = null;
  if (charterInput) {
    const [onKey, onInput] = charterInput;
    charterInput = null;
    try {
      window.removeEventListener("keydown", onKey, true); document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("engine-input", onInput, true);
    } catch (e) { /* gone with the page */ }
  }
}

function chooseModern(c) {
  if (getModern() || !(c in MODERN_CHARTERS)) return;
  modernCharter = c;
  saveModern(c);
  log("Modern charter chosen:", c);
  // For Book of Ages (and Named Regions' titles, which read it below).
  (globalThis.tgRegionsInbox ??= []).push({ type: "charter", modern: true, charter: c, name: MODERN_CHARTERS[c].name, lands: colonialLands() });
}

function chooseCharter(c, colony) {
  // Already chosen in this game (looked up in storage too, after a reload).
  let already = charter;
  try { already = getCharter(Players.get(GameContext.localPlayerID)); } catch (e) { /* the session's choice */ }
  if (already) return;
  charter = c;
  saveCharter(c);
  log("Charter chosen:", c);
  const renamed = renameFirstColony();
  // For Book of Ages.
  (globalThis.tgRegionsInbox ??= []).push({ type: "charter", charter: c, name: CHARTERS[c].name,
    colony: renamed ?? colony ?? null, was: renamed ? colony : null });
}

// The charter fires after the first colony is founded, so that colony was
// named before the choice. Give it a name that fits the charter.
function renameFirstColony() {
  if (charter === "crown") return null; // already has an official name
  try {
    const player = Players.get(GameContext.localPlayerID);
    const colonies = player.Cities.getCities().filter((c) => !c.isCapital && isDistantLands(player, c.location));
    if (colonies.length !== 1) return null;
    const city = colonies[0];
    const current = Locale.compose(city.name);
    if (!allCurated.includes(current)) return null; // only replace a name we gave it
    const name = pickName(player, current);
    // The charter's own kind of name only: if it falls back to the curated
    // list (a civ with no fort form, say), the colony keeps the curated name
    // it has rather than swapping it for another.
    if (!name || name === current || allCurated.includes(name)) return null;
    if (rename(city.id, name)) { used.add(name); log(`Charter rename ${current} -> ${name}`); return name; }
  } catch (e) { log("renameFirstColony failed", e?.message ?? e); }
  return null;
}

// ------------------------------------------------------------------ Naming

function pickName(player, ignoreName = null) {
  const civ = civTypeOf(player);
  const taken = existingNames();
  if (ignoreName) taken.delete(ignoreName);
  const free = (n) => n && !taken.has(n) && !used.has(n);

  const curated = () => (CURATED[civ] ?? []).find(free) ?? null;
  const fromHome = (pattern) => {
    if (!pattern) return null;
    for (const home of homeCityNames(player)) {
      if (home === ignoreName) continue;
      const n = pattern.replace("{city}", home);
      if (free(n)) return n;
    }
    return null;
  };
  const settlers = () => fromHome(civ in PATTERN ? PATTERN[civ] : DEFAULT_PATTERN);
  // A company post: the language's forms taken in turn by homeland town.
  const company = () => {
    const forms = POST[CIV_LANG[civ]];
    if (!forms) return null;
    for (const home of homeCityNames(player)) {
      if (home === ignoreName) continue;
      let h = 2166136261;
      for (const ch of home) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
      // About one in five a fort (where the language has one), else a post.
      const order = forms.fort && h % 10 < 2 ? [forms.fort, ...forms.posts]
        : [...forms.posts.slice(h % forms.posts.length), ...forms.posts.slice(0, h % forms.posts.length), ...(forms.fort ? [forms.fort] : [])];
      for (const f of order) {
        const n = f.replace("{city}", home);
        if (free(n)) return n;
      }
    }
    return null;
  };

  switch (namingCharter(player)) {
    case "company": return company() ?? curated() ?? settlers();
    case "free":    return settlers() ?? curated();
    default:        return curated() ?? settlers(); // crown, or no charter yet
  }
}

function rename(cityID, name) {
  // Multiplayer: only the local player's own settlements (see isMultiplayer).
  if (isMultiplayer()) {
    let owner;
    try { owner = Cities.get(cityID)?.owner; } catch (e) { owner = undefined; }
    if (owner !== GameContext.localPlayerID) return false;
  }
  // VERIFY: argument key. Copy whatever the game's own rename dialog sends —
  // search modules/base-standard/ui for NAME_CITY.
  const args = { Name: name };
  const check = Game.CityCommands.canStart(cityID, CityCommandTypes.NAME_CITY, args, false);
  if (check && check.Success === false) {
    const was = (() => { try { return Locale.compose(Cities.get(cityID)?.name ?? "?"); } catch (e) { return "?"; } })();
    log(`The game won't let ${was} be renamed ${name}`, JSON.stringify(check));
    return false;
  }
  Game.CityCommands.sendRequest(cityID, CityCommandTypes.NAME_CITY, args);
  return true;
}

// Settlements that change hands (captured, or given up in a treaty) keep the
// name their founder gave them; you can rename one yourself whenever you
// like. The game announces such a settlement just as it does a new one, so
// the spots of all settlements are noted (when the game loads, each turn, and
// as each appears), and one appearing where a settlement already stood has
// changed hands rather than been founded.
const knownSpots = new Set();
const freshness = new Map();   // city key -> true (founded here) / false (changed hands)
const spotOf = (city) => (city?.location ? `${city.location.x},${city.location.y}` : null);
function noteSpots() {
  const seen = new Set();
  const note = (p) => {
    if (!p || seen.has(p.id)) return;
    seen.add(p.id);
    for (const c of p.Cities?.getCities?.() ?? []) { const s = spotOf(c); if (s) knownSpots.add(s); }
  };
  try { for (const p of Players.getAlive()) note(p); } catch (e) { /* below */ }
  // City-states and independents too, if they aren't among the living players.
  for (let id = 0; id < 64; id++) { try { note(Players.get(id)); } catch (e) { /* none there */ } }
}
// Called the moment the game announces a settlement, before anything else.
function noteArrival(cityID, key) {
  try {
    const s = spotOf(Cities.get(cityID));
    if (!s) return;
    freshness.set(key, !knownSpots.has(s));
    knownSpots.add(s);
  } catch (e) { /* unknown: treated as founded */ }
}
// Whether a settlement changed hands rather than being founded. (The game's
// own record of who founded it is used too, where it has one.)
function changedHands(city, key) {
  if (freshness.get(key) === false) return true;
  const first = city?.originalOwner;
  return typeof first === "number" && first >= 0 && first !== city.owner;
}

function onCityAdded(cityID) {
  const key = keyOf(cityID);
  try {
    const target = decide(cityID);
    if (target) pending.set(key, target); else pending.delete(key);
  } catch (e) {
    pending.delete(key);
    log("onCityAdded failed", e?.message ?? e);
  }
}

// Returns the colonial name sent to the engine, or null if none.
// Other civs' colonies get colonial names too, but only if the game really
// renames them: a colonial name shown on the banner alone would clash with
// the plain name on every other screen. Shared with Geographic Titles.
let OTHER_CIVS = true;   // also in the chronicle's Settings
const aiRename = (globalThis.tgAiRename ??= { state: "unknown" });

function decide(cityID) {
  const city = Cities.get(cityID);
  if (!city) return null;
  const mine = city.owner === GameContext.localPlayerID;
  // In multiplayer only your own (see isMultiplayer).
  if (!mine && (!OTHER_CIVS || aiRename.state === "refused" || isMultiplayer())) return null;

  const player = Players.get(city.owner);
  if (!player || city.isCapital) return null;

  const current = Locale.compose(city.name);
  if (isColonialName(current)) return null; // already one of ours (e.g. reload)
  if (!isDistantLands(player, city.location)) return null;
  if (changedHands(city, keyOf(cityID))) { log(`${current} changed hands; it keeps its name`); return null; }

  const name = pickName(player);
  if (!name) { log("No free colonial name for", current); return null; }

  if (!rename(city.id, name)) { if (!mine) aiRename.state = "refused"; return null; }
  used.add(name);
  log(`Renamed ${current} -> ${name}`);
  if (mine && !getCharter(player)) setTimeout(() => { try { offerCharter(); } catch (e) { log("charter failed", e?.message ?? e); } }, 2500);
  if (!mine && aiRename.state === "unknown") {
    setTimeout(() => {
      try {
        const now = Locale.compose(Cities.get(cityID)?.name ?? "");
        aiRename.state = now === name ? "works" : "refused";
        log(`Other civs' settlements ${aiRename.state === "works" ? "can" : "can't"} be renamed`);
      } catch (e) { /* leave unknown */ }
    }, 3000);
  }
  return name;
}

// ------------------------------------------------------- Seat of the colonies
// Your largest colonial city (a city, never a town) is the seat of their
// government, styled by your charter: the Viceroy under the Crown, the
// Governor-General for a chartered company or a dominion, the Colonial
// Assembly for free settlers, the Prefect for provinces of the realm, the
// High Commissioner in a commonwealth. Named Regions shows it on the city's
// "Est." line and marks it in atlas view; Book of Ages records it, and
// records it again if the seat moves (to a city a quarter larger, or because
// the old seat was lost or became a town).
const SEAT_TITLE = {
  crown: "Seat of the Viceroy", company: "Seat of the Governor-General", free: "Seat of the Colonial Assembly",
  dominion: "Seat of the Governor-General", integration: "Seat of the Prefect", commonwealth: "Seat of the High Commissioner",
};
const SEAT_DEFAULT = "Seat of the Governor";
let seat = null;   // { x, y, name }
function seatTitle() {
  const p = Players.get(GameContext.localPlayerID);
  const c = (inModernAge() ? getModern() : null) ?? getCharter(p);
  return SEAT_TITLE[c] ?? SEAT_DEFAULT;
}
function loadSeat() {
  const key = gameKey();
  if (!key) return;
  try { const s = sharedGet("tg-colonial")?.seats?.[key]; if (s && Number.isFinite(s.x)) seat = s; } catch (e) { /* none */ }
}
function saveSeat() {
  const key = gameKey();
  if (!key) return;
  try {
    const sec = sharedGet("tg-colonial") ?? {};
    sec.seats = { ...(sec.seats ?? {}), [key]: seat };
    if (!seat) delete sec.seats[key];
    sharedPut("tg-colonial", sec);
  } catch (e) { log("Couldn't save the seat of the colonies", e?.message ?? e); }
}
function updateSeat() {
  const player = Players.get(GameContext.localPlayerID);
  if (!player) return;
  // VERIFY: city.isTown (true for a town); a settlement that doesn't say is taken as a city.
  const cities = player.Cities.getCities().filter((c) => !c.isCapital && c.isTown !== true && isDistantLands(player, c.location))
    .map((c) => ({ c, name: Locale.compose(c.name), pop: Number(c.population) || 0 }));
  const here = seat ? cities.find((x) => x.c.location.x === seat.x && x.c.location.y === seat.y) : null;
  const best = cities.sort((a, b) => b.pop - a.pop)[0] ?? null;
  let next = here;
  if (!here) next = best;
  else if (best && best !== here && best.pop >= here.pop * 1.25 + 1) next = best;
  if (!next) { if (seat) { seat = null; saveSeat(); } return; }
  if (here && next === here) {
    if (here.name !== seat.name) { seat.name = here.name; saveSeat(); }   // renamed: same seat
    return;
  }
  const was = seat?.name ?? null;
  seat = { x: next.c.location.x, y: next.c.location.y, name: next.name };
  saveSeat();
  const title = seatTitle();
  log(`Seat of the colonies: ${next.name}${was ? ` (was ${was})` : ""}`);
  (globalThis.tgRegionsInbox ??= []).push({ type: "seat", city: next.name, title, was,
    lands: colonialLands(), x: seat.x, y: seat.y });
}

// Defer slightly so the city is fully initialised before renaming.
engine.whenReady.then(() => {
  // Shown in the Book of Ages panel (Tools, then Settings).
  offerSettings("colonial", "Colonial Settlement Names", [
    { key: "otherCivs", label: "Other civs' colonies get colonial names too", type: "bool",
      get: () => OTHER_CIVS, set: (v) => { OTHER_CIVS = v; } },
    { key: "debug", label: "Write diagnostic lines to UI.log", type: "bool", get: () => DEBUG, set: (v) => { DEBUG = v; } },
  ]);
  noteSpots();
  setTimeout(noteSpots, 2000);
  engine.on("CityAddedToMap", (data) => {
    const cityID = data?.cityID ?? data?.id ?? data;
    noteArrival(cityID, keyOf(cityID));
    pending.set(keyOf(cityID), null); // claim it now so Geographic Titles waits
    setTimeout(() => onCityAdded(cityID), 250);
  });
  engine.on("TurnBegin", () => noteSpots());
  if (nativeCharter()) { watchCharterButtons(); log("The charter is the game's own event"); }
  if (nativeModern()) { watchModernButtons(); log("The Modern charter is the game's own event"); }
  // For Named Regions: the charters chosen in this game, for the title its
  // colonies' lands carry.
  globalThis.tgColonialSeat = () => (seat ? { x: seat.x, y: seat.y, name: seat.name, title: seatTitle() } : null);
  loadSeat();
  setTimeout(() => { try { updateSeat(); } catch (e) { log("seat failed", e?.message ?? e); } }, 7000);
  engine.on("TurnBegin", () => { try { updateSeat(); } catch (e) { log("seat failed", e?.message ?? e); } });
  globalThis.tgColonialCharter = () => {
    let exploration = null;
    try { exploration = getCharter(Players.get(GameContext.localPlayerID)); } catch (e) { /* none */ }
    return { exploration, modern: getModern() };
  };
  // A colony already standing without a charter (an older save, or "Decide
  // later"): offer it a little after loading, and again each turn.
  setTimeout(() => { try { offerCharter(); } catch (e) { log("charter failed", e?.message ?? e); } }, 6000);
  engine.on("TurnBegin", () => { try { offerCharter(); } catch (e) { /* next turn */ } });
  log("loaded");
});

})();
