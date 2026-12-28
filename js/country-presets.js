/* Country Presets, Universal Packing Checklist & Global City Coordinates (v28) */
(function(global){
  "use strict";

  var COUNTRY_PRESETS = {
    JP: {
      code: "JP",
      name: "日本",
      flag: "🇯🇵",
      currency: "JPY",
      currencyName: "日元",
      currencySymbol: "円",
      currencyPrefix: "¥",
      defaultRate: 24.1,
      speechLang: "ja-JP",
      isJapan: true,
      defaultCities: ["东京", "大阪", "京都", "札幌", "冲绳"],
      emergency: {
        urgent: [
          { num:"110", tel:"110", label:"警察 / 报警", cls:"" },
          { num:"119", tel:"119", label:"急救 / 火警", cls:"fire" }
        ],
        list: [
          { name:"驻日本大使馆（领保热线）", num:"03-6450-2195", tel:"+81364502195", desc:"东京及关东周边领事保护与协助" },
          { name:"驻大阪总领馆", num:"06-6445-9427", tel:"+81664459427", desc:"大阪 / 京都 / 关西领事保护" },
          { name:"外交部全球领保应急热线", num:"+86-10-12308", tel:"+861012308", desc:"24 小时全球领事保护与服务呼叫中心" },
          { name:"JNTO 日本游客中文热线", num:"050-3816-2787", tel:"+815038162787", desc:"24 小时中 / 英 / 日旅游与应急求助" }
        ]
      },
      phrases: [
        { g: "🍜 点餐 / 吃饭", items: [
          ["辛くできますか？激辛でお願いします", "卡拉哭 得基马斯嘎？盖基卡拉 得 哦内嘎一 西马斯", "可以加辣吗？要特辣", "Can you make it spicy? Extra spicy, please."],
          ["これをください", "阔嘞 哦 酷大塞", "要这个（指着菜单点）", "This one, please."],
          ["おすすめはなんですか？", "哦苏苏麦 哇 南 德斯嘎", "有什么推荐？", "What do you recommend?"],
          ["会計お願いします", "开开 哦内嘎一 西马斯", "买单／结账", "Check, please."],
          ["カード使えますか？", "卡多 呲卡爱马斯 嘎", "能刷卡吗？", "Can I pay by card?"]
        ]},
        { g: "🛍 购物 / 退税", items: [
          ["免税でお願いします", "门泽一 得 哦内嘎一 西马斯", "请给我办免税／退税", "Tax-free, please."],
          ["試着してもいいですか？", "西恰哭 西忒 摩一 德斯嘎", "可以试穿吗？", "Can I try this on?"]
        ]},
        { g: "🚨 求助 / 应急", items: [
          ["助けてください", "塔斯开忒 酷大塞", "请帮帮我（紧急）", "Help me, please!"],
          ["病院に行きたいです", "比哟因 你 一开太一 德斯", "我想去医院", "I need to go to a hospital."],
          ["中国語が分かる人はいますか？", "粗高阔够 嘎 瓦嘎路 西托 哇 一马斯 嘎", "有懂中文的人吗？", "Does anyone speak Chinese?"]
        ]},
        { g: "⛩ 礼貌用语", items: [
          ["すみません", "西马森", "不好意思／劳驾", "Excuse me."],
          ["ありがとうございます", "阿里嘎多 高咋一马斯", "谢谢", "Thank you."]
        ]}
      ]
    },
    TH: {
      code: "TH",
      name: "泰国",
      flag: "🇹🇭",
      currency: "THB",
      currencyName: "泰铢",
      currencySymbol: "฿",
      currencyPrefix: "฿",
      defaultRate: 4.7,
      speechLang: "th-TH",
      isJapan: false,
      defaultCities: ["曼谷", "清迈", "普吉岛", "芭提雅"],
      emergency: {
        urgent: [
          { num:"191", tel:"191", label:"报警 / 警察", cls:"" },
          { num:"1669", tel:"1669", label:"急救医疗", cls:"fire" }
        ],
        list: [
          { name:"泰国旅游警察（支持中文）", num:"1155", tel:"1155", desc:"24 小时旅游纠纷、失物与紧急求助热线" },
          { name:"驻泰国大使馆领保电话", num:"02-245-7010", tel:"+6622457010", desc:"曼谷及泰国领区中国公民领事保护" },
          { name:"外交部全球领保应急热线", num:"+86-10-12308", tel:"+861012308", desc:"24 小时全球领事保护与服务呼叫中心" }
        ]
      },
      phrases: [
        { g: "🍜 点餐 / 吃饭", items: [
          ["เอาอันนี้ครับ/ค่ะ", "ao an-nee khrap/kha", "要这个（指菜单）", "This one, please."],
          ["เผ็ดมากได้ไหม", "phet maak dai mai", "可以做很辣吗？", "Can you make it very spicy?"],
          ["ไม่ใส่ผักชี", "mai sai phak-chee", "不要香菜", "No cilantro / coriander, please."],
          ["เช็คบิลด้วยครับ/ค่ะ", "check bin duay", "买单 / 结账", "Check / bill, please."],
          ["รับบัตรเครดิตไหม", "rap bat credit mai", "能刷信用卡吗？", "Do you accept credit cards?"]
        ]},
        { g: "🛍 购物 / 退税", items: [
          ["ขอทำ VAT Refund ด้วย", "kho tham VAT refund", "请帮我开退税单（PP10）", "Can I get a VAT refund form (PP10), please?"],
          ["ลดราคาได้ไหม", "lot raa-khaa dai mai", "可以便宜一点吗？", "Can you give a discount?"]
        ]},
        { g: "🚨 求助 / 应急", items: [
          ["ช่วยด้วย", "chuay duay", "请帮帮我（紧急）", "Help me, please!"],
          ["ไปโรงพยาบาล", "pai rong-pha-yaa-baan", "我要去医院", "I need to go to a hospital."],
          ["ขอบคุณครับ/ค่ะ", "khop khun khrap/kha", "谢谢", "Thank you."]
        ]}
      ]
    },
    KR: {
      code: "KR",
      name: "韩国",
      flag: "🇰🇷",
      currency: "KRW",
      currencyName: "韩元",
      currencySymbol: "₩",
      currencyPrefix: "₩",
      defaultRate: 195,
      speechLang: "ko-KR",
      isJapan: false,
      defaultCities: ["首尔", "釜山", "济州岛"],
      emergency: {
        urgent: [
          { num:"112", tel:"112", label:"报警 / 警察", cls:"" },
          { num:"119", tel:"119", label:"急救 / 火警", cls:"fire" }
        ],
        list: [
          { name:"韩国旅游咨询热线（中文）", num:"1330", tel:"+8221330", desc:"24 小时免费中文翻译与旅游求助" },
          { name:"驻韩国大使馆领保电话", num:"02-755-0572", tel:"+8227550572", desc:"首尔及韩国领事保护与协助" },
          { name:"外交部全球领保应急热线", num:"+86-10-12308", tel:"+861012308", desc:"24 小时全球领事保护与服务呼叫中心" }
        ]
      },
      phrases: [
        { g: "🍜 点餐 / 吃饭", items: [
          ["이거 주세요", "i-geo ju-se-yo", "请给我这个", "This one, please."],
          ["맵게 해 주세요", "maep-ge hae ju-se-yo", "请做辣一点", "Please make it spicy."],
          ["계산해 주세요", "gye-san-hae ju-se-yo", "请结账", "Check, please."],
          ["카드 되나요?", "ka-deu doe-na-yo", "可以刷卡吗？", "Can I pay by card?"]
        ]},
        { g: "🛍 购物 / 退税", items: [
          ["텍스 리펀드 되나요?", "tek-seu ri-peon-deu doe-na-yo", "这里可以退税吗？", "Is tax refund available here?"]
        ]},
        { g: "🚨 求助 / 应急", items: [
          ["도와주세요", "do-wa-ju-se-yo", "请帮帮我", "Please help me!"],
          ["중국어 할 줄 아세요?", "jung-gu-geo hal jul a-se-yo", "会说中文吗？", "Do you speak Chinese?"],
          ["감사합니다", "gam-sa-ham-ni-da", "谢谢", "Thank you."]
        ]}
      ]
    },
    EU: {
      code: "EU",
      name: "欧洲（欧元区）",
      flag: "🇪🇺",
      currency: "EUR",
      currencyName: "欧元",
      currencySymbol: "€",
      currencyPrefix: "€",
      defaultRate: 0.13,
      speechLang: "en-US",
      isJapan: false,
      defaultCities: ["巴黎", "罗马", "巴塞罗那", "阿姆斯特丹", "慕尼黑", "米兰"],
      emergency: {
        urgent: [
          { num:"112", tel:"112", label:"欧盟通用报警/急救", cls:"fire" },
          { num:"12308", tel:"+861012308", label:"中国外交部领保", cls:"" }
        ],
        list: [
          { name:"外交部全球领保应急热线", num:"+86-10-12308", tel:"+861012308", desc:"24 小时全球领事保护与协助（欧洲各国通用）" },
          { name:"欧盟统一急救/报警", num:"112", tel:"112", desc:"欧盟境内手机无卡亦可拨打，支持英语接听" }
        ]
      },
      phrases: [
        { g: "🍽 点餐 / 吃饭", items: [
          ["Could I have this one, please?", "点菜单手势配合", "请给我点这个", "Could I have this one, please?"],
          ["Could you make it spicy?", "加辣提醒", "可以做辣一点吗？", "Could you make it spicy?"],
          ["Tap water, please / Still water, please.", "区分免费自来水与瓶装无气水", "请给我白水 / 无气矿泉水", "Tap water / Still water, please."],
          ["Check, please. Can I pay by card?", "结账刷卡", "请买单，可以刷卡吗？", "Check, please. Can I pay by card?"]
        ]},
        { g: "🛍 购物 / 退税", items: [
          ["Could I get a Tax-Free / VAT Refund form?", "欧洲购物退税（Global Blue / Planet）", "请问可以开退税单吗？", "Could I get a Tax-Free form, please?"]
        ]},
        { g: "🚨 求助 / 应急", items: [
          ["Excuse me, I need help.", "紧急求助", "不好意思，我需要帮助", "Excuse me, I need help."],
          ["I lost my passport. Where is the police station?", "护照遗失报警", "我护照丢了，警察局在哪？", "I lost my passport."]
        ]}
      ]
    },
    SG: {
      code: "SG",
      name: "新加坡",
      flag: "🇸🇬",
      currency: "SGD",
      currencyName: "新元",
      currencySymbol: "S$",
      currencyPrefix: "S$",
      defaultRate: 0.185,
      speechLang: "en-SG",
      isJapan: false,
      defaultCities: ["新加坡"],
      emergency: {
        urgent: [
          { num:"999", tel:"999", label:"报警 / 警察", cls:"" },
          { num:"995", tel:"995", label:"急救 / 火警", cls:"fire" }
        ],
        list: [
          { name:"驻新加坡大使馆领保电话", num:"6475-0165", tel:"+6564750165", desc:"24 小时领事保护与协助" },
          { name:"外交部全球领保应急热线", num:"+86-10-12308", tel:"+861012308", desc:"24 小时全球领事保护与服务呼叫中心" }
        ]
      },
      phrases: [
        { g: "🍜 点餐 / 购物", items: [
          ["This one, please. Extra spicy if possible!", "新加坡大多通用中文与英语", "要这个，可以加辣！", "This one, please. Extra spicy!"],
          ["Can I get a GST tourist refund (eTRS)?", "满 S$100 可办电子退税", "请问可以办旅客电子退税（eTRS）吗？", "Can I get a GST refund?"],
          ["Bill, please. Do you accept Visa / Alipay?", "结账支付", "请买单，支持 Visa 或支付宝吗？", "Bill, please."]
        ]}
      ]
    },
    US: {
      code: "US",
      name: "美国",
      flag: "🇺🇸",
      currency: "USD",
      currencyName: "美元",
      currencySymbol: "$",
      currencyPrefix: "$",
      defaultRate: 0.138,
      speechLang: "en-US",
      isJapan: false,
      defaultCities: ["纽约", "洛杉矶", "旧金山", "西雅图", "拉斯维加斯"],
      emergency: {
        urgent: [
          { num:"911", tel:"911", label:"报警 / 急救 / 火警", cls:"fire" },
          { num:"12308", tel:"+861012308", label:"中国外交部领保", cls:"" }
        ],
        list: [
          { name:"驻美国大使馆领保电话", num:"+1-202-495-2216", tel:"+12024952216", desc:"领事保护与协助热线" },
          { name:"外交部全球领保应急热线", num:"+86-10-12308", tel:"+861012308", desc:"24 小时全球领事保护与服务呼叫中心" }
        ]
      },
      phrases: [
        { g: "🍔 点餐 / 日常", items: [
          ["Could I get this, please? To go / For here.", "堂食 For here / 打包 To go", "请给我这个，堂食 / 打包", "Could I get this, please?"],
          ["Could we have the check, please?", "美国餐厅通常需加小费 15–20%", "请给我们结账", "Could we have the check, please?"],
          ["Excuse me, could you help me with directions?", "问路求助", "打扰一下，能帮我指个路吗？", "Excuse me, could you help me?"]
        ]}
      ]
    },
    GB: {
      code: "GB",
      name: "英国",
      flag: "🇬🇧",
      currency: "GBP",
      currencyName: "英镑",
      currencySymbol: "£",
      currencyPrefix: "£",
      defaultRate: 0.108,
      speechLang: "en-GB",
      isJapan: false,
      defaultCities: ["伦敦", "爱丁堡", "曼彻斯特", "牛津"],
      emergency: {
        urgent: [
          { num:"999", tel:"999", label:"报警 / 急救 / 火警", cls:"fire" },
          { num:"111", tel:"111", label:"NHS 非紧急医疗", cls:"" }
        ],
        list: [
          { name:"驻英国大使馆领保电话", num:"020-7299-4049", tel:"+442072994049", desc:"英国境内中国公民领事保护与协助" },
          { name:"外交部全球领保应急热线", num:"+86-10-12308", tel:"+861012308", desc:"24 小时全球领事保护与服务呼叫中心" }
        ]
      },
      phrases: [
        { g: "🍽 点餐 / 日常", items: [
          ["Could I have this one, please?", "点餐", "请给我来这个", "Could I have this one, please?"],
          ["Could we get the bill, please?", "结账（英国常说 bill）", "请问可以买单吗？", "Could we get the bill, please?"],
          ["Do you accept contactless card?", "英国公交地铁与小店广泛支持拍卡", "可以拍卡支付吗？", "Do you accept contactless card?"]
        ]}
      ]
    },
    OTHER: {
      code: "OTHER",
      name: "其他国家 / 自定义",
      flag: "🌍",
      currency: "USD",
      currencyName: "外币",
      currencySymbol: "$",
      currencyPrefix: "$",
      defaultRate: 0.14,
      speechLang: "en-US",
      isJapan: false,
      defaultCities: [],
      emergency: {
        urgent: [
          { num:"112", tel:"112", label:"国际通用紧急电话", cls:"fire" },
          { num:"12308", tel:"+861012308", label:"外交部全球领保", cls:"" }
        ],
        list: [
          { name:"外交部全球领保应急热线", num:"+86-10-12308", tel:"+861012308", desc:"24 小时全球领事保护与服务呼叫中心" }
        ]
      },
      phrases: [
        { g: "🍽 通用英语短句", items: [
          ["This one, please.", "指菜单通用", "请给我这个", "This one, please."],
          ["Can you make it spicy?", "加辣", "可以做辣一点吗？", "Can you make it spicy?"],
          ["Check / Bill, please. Can I pay by card?", "结账刷卡", "请买单，可以刷卡吗？", "Check, please. Can I pay by card?"],
          ["Excuse me, I need help.", "紧急求助", "不好意思，我需要帮助", "Excuse me, I need help."]
        ]}
      ]
    }
  };

  var UNIVERSAL_PACK_GROUPS = [
    {
      id: "u_doc",
      title: "证件与支付",
      items: [
        { id:"up_passport", name:"护照（确认有效期 6 个月以上）", tag:"必带", note:"登机、入住酒店、退税均需原件，建议拍照备份首页" },
        { id:"up_visa", name:"签证 / 电子入境卡 / 返程机票单", tag:"必带", note:"提前存好离线 PDF 与截图" },
        { id:"up_card", name:"Visa / Mastercard 实体信用卡 + 银联卡", tag:"必带", note:"境外预订、拍卡交通、押金与免税消费必备" },
        { id:"up_cash", name:"适量当地现金", note:"小店餐饮、巴士、小费与应急备用" }
      ]
    },
    {
      id: "u_net",
      title: "网络与出行 App",
      items: [
        { id:"up_sim", name:"境外流量卡 / eSIM + 取卡针", tag:"必带", note:"出发前确认激活流程与漫游设置" },
        { id:"up_gmaps", name:"Google Maps（收藏酒店并下载离线地图）", note:"点本应用「导航 ↗」可直接拉起公交路线" },
        { id:"up_voucher", name:"酒店确认单 / 门票 / 当地交通券截图", note:"提前整理好以便无信号时出示" }
      ]
    },
    {
      id: "u_elec",
      title: "电子与日常应急",
      items: [
        { id:"up_power", name:"充电宝（必须随身，不可托运）", tag:"红线", note:"核对航空 Wh 标示清晰" },
        { id:"up_plug", name:"全球万能转换插头 + 多口充电器", note:"提前确认目的地插座规格" },
        { id:"up_med", name:"常用感冒 / 肠胃 / 晕车药 + 创可贴", note:"按行程天数备齐个人常用药" },
        { id:"up_rain", name:"折叠晴雨伞 + 轻便收纳袋", note:"应对突发天气与购物收纳" }
      ]
    }
  ];

  var CITY_COORDS = {
    "札幌": { lat:43.062, lon:141.354, tz:"Asia/Tokyo" },
    "小樽": { lat:43.191, lon:140.994, tz:"Asia/Tokyo" },
    "旭川": { lat:43.771, lon:142.365, tz:"Asia/Tokyo" },
    "美瑛": { lat:43.591, lon:142.469, tz:"Asia/Tokyo" },
    "东京": { lat:35.676, lon:139.650, tz:"Asia/Tokyo" },
    "大阪": { lat:34.694, lon:135.502, tz:"Asia/Tokyo" },
    "京都": { lat:35.012, lon:135.768, tz:"Asia/Tokyo" },
    "冲绳": { lat:26.212, lon:127.681, tz:"Asia/Tokyo" },
    "那霸": { lat:26.212, lon:127.681, tz:"Asia/Tokyo" },
    "福冈": { lat:33.590, lon:130.402, tz:"Asia/Tokyo" },
    "名古屋": { lat:35.181, lon:136.906, tz:"Asia/Tokyo" },
    "河口湖": { lat:35.501, lon:138.764, tz:"Asia/Tokyo" },
    "富士山": { lat:35.501, lon:138.764, tz:"Asia/Tokyo" },
    "曼谷": { lat:13.756, lon:100.502, tz:"Asia/Bangkok" },
    "清迈": { lat:18.788, lon:98.985, tz:"Asia/Bangkok" },
    "普吉": { lat:7.880, lon:98.392, tz:"Asia/Bangkok" },
    "芭提雅": { lat:12.924, lon:100.882, tz:"Asia/Bangkok" },
    "首尔": { lat:37.567, lon:126.978, tz:"Asia/Seoul" },
    "釜山": { lat:35.180, lon:129.076, tz:"Asia/Seoul" },
    "济州": { lat:33.499, lon:126.531, tz:"Asia/Seoul" },
    "新加坡": { lat:1.352, lon:103.820, tz:"Asia/Singapore" },
    "吉隆坡": { lat:3.139, lon:101.687, tz:"Asia/Kuala_Lumpur" },
    "巴厘岛": { lat:-8.409, lon:115.189, tz:"Asia/Makassar" },
    "巴黎": { lat:48.857, lon:2.352, tz:"Europe/Paris" },
    "罗马": { lat:41.903, lon:12.496, tz:"Europe/Rome" },
    "米兰": { lat:45.464, lon:9.190, tz:"Europe/Rome" },
    "佛罗伦萨": { lat:43.770, lon:11.256, tz:"Europe/Rome" },
    "威尼斯": { lat:45.441, lon:12.315, tz:"Europe/Rome" },
    "巴塞罗那": { lat:41.387, lon:2.170, tz:"Europe/Madrid" },
    "马德里": { lat:40.417, lon:-3.704, tz:"Europe/Madrid" },
    "阿姆斯特丹": { lat:52.368, lon:4.904, tz:"Europe/Amsterdam" },
    "慕尼黑": { lat:48.135, lon:11.582, tz:"Europe/Berlin" },
    "柏林": { lat:52.520, lon:13.405, tz:"Europe/Berlin" },
    "苏黎世": { lat:47.377, lon:8.542, tz:"Europe/Zurich" },
    "伦敦": { lat:51.507, lon:-0.128, tz:"Europe/London" },
    "爱丁堡": { lat:55.953, lon:-3.188, tz:"Europe/London" },
    "纽约": { lat:40.713, lon:-74.006, tz:"America/New_York" },
    "洛杉矶": { lat:34.052, lon:-118.244, tz:"America/Los_Angeles" },
    "旧金山": { lat:37.775, lon:-122.419, tz:"America/Los_Angeles" },
    "西雅图": { lat:47.606, lon:-122.332, tz:"America/Los_Angeles" },
    "悉尼": { lat:-33.869, lon:151.209, tz:"Australia/Sydney" },
    "墨尔本": { lat:-37.814, lon:144.963, tz:"Australia/Melbourne" },
    "奥克兰": { lat:-36.851, lon:174.764, tz:"Pacific/Auckland" },
    "香港": { lat:22.319, lon:114.169, tz:"Asia/Hong_Kong" }
  };

  function matchCityCoord(cityText){
    var s = String(cityText || "");
    var keys = Object.keys(CITY_COORDS);
    for(var i=0;i<keys.length;i++){
      if(s.indexOf(keys[i]) >= 0) return Object.assign({ name: keys[i] }, CITY_COORDS[keys[i]]);
    }
    return null;
  }

  function getCountryPreset(code){
    return COUNTRY_PRESETS[code] || COUNTRY_PRESETS.OTHER;
  }

  global.COUNTRY_PRESETS = COUNTRY_PRESETS;
  global.UNIVERSAL_PACK_GROUPS = UNIVERSAL_PACK_GROUPS;
  global.CITY_COORDS = CITY_COORDS;
  global.matchCityCoord = matchCityCoord;
  global.getCountryPreset = getCountryPreset;
})(typeof window !== "undefined" ? window : globalThis);
