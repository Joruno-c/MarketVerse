import { createHash } from 'node:crypto'

// Project business labels reviewed against the 2026-12-11 US directory.
// The digest binds the complete title, ID, classification and applicable
// independent fields in usBusiness.ts. Recheck each issuer before renewal.
export const reviewDay = '2026-12-11'
export const businessLinks = {
  BCX: 'https://www.sec.gov/Archives/edgar/data/1506289/000119312526381467/d154656dncsrs.htm',
  CODI: 'https://www.sec.gov/Archives/edgar/data/1345122/000134512626000067/codi-20261101.htm',
  CRESY: 'https://www.sec.gov/Archives/edgar/data/1034957/000165495426009074/cresud_20f.htm',
  DGXX: 'https://www.sec.gov/Archives/edgar/data/1854368/000121390026119394/ea0312132-10q_digipower.htm',
  CEF: 'https://www.sec.gov/data-research/sec-markets-data/closed-end-fund-information',
  FLYW: 'https://www.sec.gov/Archives/edgar/data/1580560/000162828026069661/flyw-20260930.htm',
  GEO: 'https://investors.geogroup.com/news-releases/news-release-details/geo-group-announces-change-corporate-structure',
  GLI: 'https://www.sec.gov/Archives/edgar/data/2057463/000110465926065237/tm2615239d1_ex99-1.htm',
  GLU: 'https://gabelli.com/ticker/glu/',
  GVAI: 'https://goodvision.ai/news/goodvision-ai-begins-trading-on-the-nasdaq-stock-exchange',
  GVH: 'https://www.sec.gov/Archives/edgar/data/1978527/000121390026077792/ea0297636-f1_globavend.htm',
  KODK: 'https://www.sec.gov/Archives/edgar/data/31235/000119312526445409/kodk-ex99_1.htm',
  LLYV: 'https://www.sec.gov/Archives/edgar/data/2078416/000110465926123440/tmb-20260930x10q.htm',
  NXB: 'https://www.sec.gov/Archives/edgar/data/2067767/000149315226047590/form8-k.htm',
  BDC: 'https://www.sec.gov/open/datasets-bdc.html',
  TRLN: 'https://www.sec.gov/Archives/edgar/data/1162194/000119312526490415/d11490dex991.htm',
  ZYMX: 'https://www.sec.gov/Archives/edgar/data/1964314/000149315226055126/ex99-1.htm',
  MA: 'https://www.sec.gov/Archives/edgar/data/1141391/000119312526261669/d128075d8k.htm',
} as const

// Stable instruments, even after the dated business review expires.
export const trustTitles: ReadonlyMap<string, string> = new Map([
  ['BCX', 'fb23841356d696411cb7f3a85fe4ac07'],
  ['CODI', 'c44a16bdd17d4570a4ea1473f5cec64f'],
  ['ETO', 'e89142ddec2aeeb9006e43993fb4dff1'],
  ['GLU', 'f373cfdeaa24db37c3633f4dc8edcf99'],
  ['SOR', 'bea9ae698b1acbb129ce3fd30d4176b5'],
])

type Entry = readonly [
  symbol: string,
  digest: string,
  cik: number | undefined,
  sector: string,
  detail: string,
  link?: keyof typeof businessLinks,
]
export type ReviewBasis = 'issuer' | 'registry' | 'profiles' | 'correction'
export type Review = {
  basis: ReviewBasis
  digest: string
  cik?: number
  sector: string
  detail: string
  href?: string
}
const evidence = new Map<string, Review>()
function add(basis: ReviewBasis, rows: readonly Entry[]) {
  for (const [symbol, digest, cik, sector, detail, link] of rows) {
    evidence.set(symbol, { basis, digest, cik, sector, detail, href: link && businessLinks[link] })
  }
}

// CODI is the trust CIK in the joint filing, not its operating LLC. GVAI,
// TRLN and ZYMX were checked in the issuer notice for the new listing or
// symbol. These records do not infer a CIK from a prior ticker.
add('issuer', [
  [
    'BCX',
    '18524476d4022c80fade74d0fb3ce066',
    1506289,
    '其他证券',
    '资源与商品策略封闭式基金',
    'BCX',
  ],
  ['CODI', 'c3cdcde76df879b2752c99ffb4602a9e', 1345126, '其他证券', '多元控股信托受益份额', 'CODI'],
  ['CRESY', '1c5629c29eb26593ae143ae1754134d5', 1034957, '工业', '农业与地产综合经营', 'CRESY'],
  [
    'DGXX',
    '1ba7d7205ca6e26cefd515bf041a92d7',
    1854368,
    '公用事业',
    '电力与数据中心基础设施',
    'DGXX',
  ],
  ['FLYW', 'b6da5b349ec20070a38fe0dc19523a87', 1580560, '信息技术', '支付技术服务', 'FLYW'],
  ['GEO', '81354072b9d15c9eccb545b69cbd1d1d', 923796, '工业', '安全设施与社区监管服务', 'GEO'],
  ['GLIBA', 'd2e9ace502ed3b8fde7213d50f8d7a08', 2057463, '通信服务', '通信网络与宽带服务', 'GLI'],
  ['GLIBK', '5041a17b5e17ed5764fa2fffb4583052', 2057463, '通信服务', '通信网络与宽带服务', 'GLI'],
  [
    'GLU',
    'd06193801c1e7f72fc8351f2762a0a94',
    1282957,
    '其他证券',
    '全球公用事业与收益封闭式基金',
    'GLU',
  ],
  [
    'GVAI',
    '8b30f09e79c9f025cc849cfa2117db93',
    undefined,
    '信息技术',
    '人工智能推理与云基础设施',
    'GVAI',
  ],
  ['GVH', 'b3ab0c4bb4e5160d037c1599cee3d796', 1978527, '工业', '电商物流', 'GVH'],
  ['KODK', '00b85e4928dc1fce184d8769881903ca', 31235, '工业', '商业印刷及先进材料', 'KODK'],
  ['LLYVA', 'ef2b0ea338978886b05acb6e22511a7a', 2078416, '通信服务', '现场娱乐投资', 'LLYV'],
  ['LLYVK', '35474ab8942b29f73fd4908f0c9c7f5f', 2078416, '通信服务', '现场娱乐投资', 'LLYV'],
  ['NXB', '450c321bdb7d645c13f622a7634fd6a6', 2067767, '可选消费', '船艇销售', 'NXB'],
  ['TRLN', 'ebe6679257970570f4408c47e73f66f3', 1162194, '医疗健康', '肿瘤药物研发', 'TRLN'],
  ['ZYMX', '7da683e9a260aa16af8e90f1daca173c', 1964314, '工业', '工业容器及数字平台', 'ZYMX'],
])

add('registry', [
  ['ETO', '004e89c6dc672970c0637dc9b282c8fd', 1281926, '其他证券', '全球股息策略封闭式基金', 'CEF'],
  ['PNNT', 'f714cfab8c15118d6ff3e72deb7c905d', 1383414, '金融', '业务发展公司', 'BDC'],
  ['SAR', '7614788c1f31b7f4df6a9bdc04b051d4', 1377936, '金融', '业务发展公司', 'BDC'],
  ['SOR', '4f7f2d5e3bcafb9322f6c4bde5293032', 91847, '其他证券', '封闭式投资基金', 'CEF'],
])

add('profiles', [
  ['BUD', 'c0ccc6265862db4640476d8e7a143835', 1668717, '必选消费', '啤酒酿造'],
  ['BVN', '254b18256c7f4a84035c22bb2a71183f', 1013131, '原材料', '贵金属采矿'],
  ['CD', 'c27a40b58ee972e78eba775ef518fc7b', 1527762, '金融', '资本市场服务'],
  ['CIG', '2fbc6349fe3b3bb62f50b993deb75fad', 1157557, '公用事业', '电力公用事业'],
  ['CIGI', '6ac388078568fa8f48dce882e4e273e4', 913353, '房地产', '房地产服务'],
  ['CPF', 'ec76e365a4bb57fe04a51328c1cde837', 701347, '金融', '银行'],
  ['CX', 'afa210fbf077fb5dd9a8b83a5821d170', 1076378, '原材料', '建筑材料'],
  ['EDN', '22d9c1983b3ddc2f43114b0a4ac24e61', 1395213, '公用事业', '配电服务'],
  ['EDU', '2211d1c5eca61f32e2b578da27483386', 1372920, '可选消费', '教育与培训'],
  ['ERIC', '8a7b0aaffb0bffc5307e91087901c0fc', 717826, '信息技术', '通信设备'],
  ['GFL', '75adf7342dc8e5ab18c30761006bf6b0', 1780232, '工业', '废弃物管理'],
  ['GOOD', 'ead168316023b241fc7c68c11f4456b8', 1234006, '房地产', '多元化房地产信托'],
  ['GOOS', '7ecf3119b2626d1e3f600b60e949e0a0', 1690511, '可选消费', '服装制造'],
  ['IRS', '18564696504a2bda041542108433d62a', 933267, '房地产', '房地产开发与服务'],
  ['LND', '084bc3fe53fb04b058297707b8d9293a', 1499849, '必选消费', '农产品与农地经营'],
  ['LOGI', '8d9db3416a6e6516f364324ac9932ccc', 1032975, '信息技术', '计算机硬件与外设'],
  ['LSPD', '5ceff7a44ae1b7d3cd2ac1054844fee7', 1823306, '信息技术', '商业应用软件'],
  ['MFG', '7d7530281fb5d014cfd1b0afd7a59fe2', 1335730, '金融', '银行'],
  ['MT', '561571d89da0ee3bae185cc96e4bf648', 1243429, '原材料', '钢铁'],
  ['NGG', '2ec3752dccb6c05909dc1d53e777da27', 1004315, '公用事业', '电网运营'],
  ['NOK', '20901e6d55d7a2a308631e46d37a18ca', 924613, '信息技术', '通信设备'],
  ['ORN', '9783377bbea58529d7bee3011588ecfe', 1402829, '工业', '工程建设'],
  ['PAC', '4a0505cadbeb1aed3de20d600626c727', 1347557, '工业', '机场运营'],
  ['PHG', '0c5568edad7c8d6f5513f2f53007d734', 313216, '医疗健康', '医疗设备'],
  ['PHI', '768f8df855735c79b5e194db557093f7', 78150, '通信服务', '电信服务'],
  ['RHP', '227a39d29e1d4fd66feb60e11605ed23', 1040829, '房地产', '酒店房地产信托'],
  ['SAN', '297d6f2775c8080696677829961128d9', 891478, '金融', '银行'],
  ['SBSW', 'd3a63f3e9626e55cc64138951d965a24', 1786909, '原材料', '贵金属采矿'],
  ['SMFG', 'a4c931656aec68f8b11402e4438d7bd8', 1022837, '金融', '银行'],
  ['STWD', '265ddd4af893b5bb04c9b474b51b9195', 1465128, '房地产', '抵押型房地产信托'],
  ['TAL', '119333797d2cce18f73c9f48b1284028', 1499620, '可选消费', '教育与培训'],
  ['TX', '5dcf57f0460e3cae12813ba14e6a9e11', 1342874, '原材料', '金属材料'],
  ['UGP', '824906e94b1605f1d5f5d05ddc909822', 1094972, '能源', '石油、天然气与燃料'],
  ['VET', '60a39b62074e405ff5f230c8859fbdf2', 1293135, '能源', '油气勘探与生产'],
  ['VOD', 'f16e69114059bcbace0b29b7c001e423', 839923, '通信服务', '移动通信服务'],
  ['WPC', '2b43b173048d1cae3176bfc7b3cb8264', 1025378, '房地产', '多元化房地产信托'],
])

// Preserve the exact SIC descriptions. These cross-checks cover specific
// combinations of medical, industrial, energy and payment services only.
// In particular MA's exchange-traded Class A is confirmed by its own 8-K.
add('correction', [
  ['A', '0adf4e705fa32d7e1605e279173a8bc2', 1090872, '医疗健康', '生命科学与医疗器械'],
  ['ABSI', 'aa3e771fbf0e1217ee484cf751038ba5', 1672688, '医疗健康', '生命科学与医疗器械'],
  ['ACN', 'db9292452952513e489016ea56f4de72', 1467373, '信息技术', '信息技术服务'],
  ['ALHC', 'fbfe0f3eeaa81ec8eacbd45b9cdda96a', 1832466, '医疗健康', '医疗保障计划'],
  ['AROC', '681b858e2373fc0fe29b854f78b111f4', 1389050, '能源', '油气设备与服务'],
  ['AVTR', '1d116c4386645475ab1e18cb827eedf8', 1722482, '医疗健康', '生命科学与医疗器械'],
  ['BIAF', '113e58ad652f20294909f159959be3fb', 1712762, '医疗健康', '生命科学与医疗器械'],
  ['BNGO', 'c96416f3023e876b6bb44e6b253b34ba', 1411690, '医疗健康', '生命科学与医疗器械'],
  ['BRKR', 'd87b5f52bafc7a1540d58b2ca5628043', 1109354, '医疗健康', '生命科学与医疗器械'],
  ['CNC', '5b8374149a1336995d2442bc3bc3d139', 1071739, '医疗健康', '医疗保障计划'],
  ['CNDT', '0a5e7a5471e46968d9916523888d71e6', 1677703, '信息技术', '信息技术服务'],
  ['CNXC', 'f17a7ed7d41fede4f944c88bc53e0913', 1803599, '信息技术', '信息技术服务'],
  ['CRL', 'be5688da08f358f225616a8f439b0874', 1100682, '医疗健康', '生命科学与医疗器械'],
  ['CTKB', '3abe5fe12d1aaba1b7c0c2261a98d8df', 1831915, '医疗健康', '生命科学与医疗器械'],
  ['DTI', '820e75762f6001715f4fb3addca2ff41', 1884516, '能源', '油气设备与服务'],
  ['DTM', 'f74fed31e70ce935bf5b90bd25709001', 1842022, '能源', '天然气输送'],
  ['ELV', 'cff7255d9e2157337a25cd21187629d4', 1156039, '医疗健康', '医疗保障计划'],
  ['EXLS', '6441e239c705e6239d9fb9a6bc237076', 1297989, '信息技术', '信息技术服务'],
  ['FET', '801bdc816b7b9fa67da6c4382951b95a', 1401257, '能源', '油气设备与服务'],
  ['HBIO', 'b5978e586bd6bd85a0eef702545082bc', 1123494, '医疗健康', '生命科学与医疗器械'],
  ['HUM', 'cfba0bf809f92feb6b1d781a7468f6d0', 49071, '医疗健康', '医疗保障计划'],
  ['ILMN', 'd093419ee3f629e60eadf64bec814c25', 1110803, '医疗健康', '生命科学与医疗器械'],
  ['INCY', 'aa7068eba33d0a1a18141e7dbe24c5d9', 879169, '医疗健康', '生命科学与医疗器械'],
  ['INVX', 'fc12351b514ff9caaa6436971828fbe5', 1042893, '能源', '油气设备与服务'],
  ['IQV', 'b68fb2d27b8435d1c041b6f473e8cf5e', 1478242, '医疗健康', '生命科学与医疗器械'],
  ['ISPC', 'ebcdf7086e6668a6f76cd7c2f33f7d06', 1558569, '医疗健康', '生命科学与医疗器械'],
  ['KGS', '93ff1bc590fb51c302a8094a961094f5', 1767042, '能源', '油气设备与服务'],
  ['MA', '853f69bd8ad5dc4cd3c29ccaa11d8247', 1141391, '金融', '支付与专业金融', 'MA'],
  ['MASS', 'd01b3f1c4a4176ed322e6c137fd0a203', 1555279, '医疗健康', '生命科学与医疗器械'],
  ['MEDP', 'e4db1bd38fc9dc2455c6c4813ea13c11', 1668397, '医疗健康', '生命科学与医疗器械'],
  ['MOH', '6a5fe789ee8a6fcb73ed50d0487729ac', 1179929, '医疗健康', '医疗保障计划'],
  ['MSCI', '884261ec05f9db3f07336ba876042105', 1408198, '金融', '金融数据与交易所服务'],
  ['MXCT', '4c8bed121d86c5bab28fbc103897bf91', 1287098, '医疗健康', '生命科学与医疗器械'],
  ['NAUT', 'd021dbb6d2093aab69b2d98d63bd05fa', 1808805, '医疗健康', '生命科学与医疗器械'],
  ['NOV', 'eb5caea6ee6e0c18b419921a2469fb82', 1021860, '能源', '油气设备与服务'],
  ['NRC', '98b95a4cb699a5ab379e02fe9a7a29c0', 70487, '医疗健康', '医疗信息服务'],
  ['NVRI', '05018a316b372280ec0979663d42d5d6', 2104052, '工业', '废弃物处理'],
  ['OABI', 'cb228d70cc961891993483443e58d30e', 1846253, '医疗健康', '生命科学与医疗器械'],
  ['OIS', 'be7d2a38c1127373e3d9a58fcc0dcb10', 1121484, '能源', '油气设备与服务'],
  ['PACB', '5bbc0cc61aec6522e9f17369f32c6504', 1299130, '医疗健康', '生命科学与医疗器械'],
  ['PRPO', 'e0bcdea6c7228806137050412b5eadb8', 1043961, '医疗健康', '生命科学与医疗器械'],
  ['PYPL', '92d9c84190ff06f3875e741d1b1a8868', 1633917, '金融', '支付与专业金融'],
  ['QRHC', 'c424ad7cd19aaddd188503d7fe17c90c', 1442236, '工业', '废弃物处理'],
  ['QTRX', 'c3007c7838bea3a92ba1e47c8300fe2d', 1503274, '医疗健康', '生命科学与医疗器械'],
  ['RSG', '23369053b7ef33d0cec7e43b678b301e', 1060391, '工业', '废弃物处理'],
  ['RVTY', '655646f0f539f5ac42b805f2e7cecf26', 31791, '医疗健康', '生命科学与医疗器械'],
  ['SMC', 'dd1ef2522c259554bb8766a1d2f001d2', 2024218, '能源', '天然气输送'],
  ['TMO', 'baf41a21da79bb206adf2e259a4ea6b1', 97745, '医疗健康', '生命科学工具'],
  ['TPL', '4008606be3e5494df4c5ae2d3101f10b', 1811074, '能源', '油气收益权'],
  ['TRP', '1f66c93eac2f5f6e32e1c209ba0f5b7c', 1232384, '能源', '天然气输送'],
  ['TXG', '762523299bee1e2789ab9bb2c74330ed', 1770787, '医疗健康', '生命科学与医疗器械'],
  ['WM', '7dbf28c9adca785e4997d6f051c9bee5', 823768, '工业', '废弃物处理'],
  ['WMB', 'cab6070b2ef27f64b49a3c016303e8ba', 107263, '能源', '天然气输送'],
  ['WU', '6f421d1698a5f9e63bb6f5652ddcb604', 1365135, '金融', '支付与专业金融'],
])

export const reviewedBusiness: ReadonlyMap<string, Review> = evidence

export function reviewDigest(fields: readonly unknown[]) {
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex').slice(0, 32)
}
export function reviewedTrust(symbol: string, id: string, name: string) {
  const title = trustTitles.get(symbol)
  return !!title && title === reviewDigest([id, name])
}

// Cross-check the issuer when the same scan also loaded the SEC directory.
export const officialRegistrants: ReadonlyMap<string, string> = new Map([
  ['BCX', '90e8861a265d27dd50fd950916f2a637'],
  ['CODI', 'e9c8e9e893681503b2616b1fd306d4f3'],
  ['CRESY', '9f857173f958193d536c933b93eb8ca0'],
  ['DGXX', 'b955a33ea4699431552c98f8ae0f8d29'],
  ['ETO', 'a53034b73e31ec5da5f1fa6873cabec0'],
  ['FLYW', 'b6bbd2ab893f966b70bad54e4e8106f5'],
  ['GEO', '6996950d3d8f7b993a9f9360a4f51714'],
  ['GLIBA', '98e2eff71dfc7875aaf771f0216c2b55'],
  ['GLIBK', '98e2eff71dfc7875aaf771f0216c2b55'],
  ['GLU', '3fa4d1704de40344d6d4f40a6c73c038'],
  ['GVH', 'a663960836d6ec558c67589a53147f80'],
  ['KODK', 'faff4fdcac75da55119e01944681084a'],
  ['LLYVA', 'f74fd1ed928424d40f37b3aa638277fd'],
  ['LLYVK', 'f74fd1ed928424d40f37b3aa638277fd'],
  ['NXB', 'c53c1dc32ae9fd0243fa43dea846cc26'],
  ['PNNT', '02f6a9f4aaff6bb64497f78e79cd34ec'],
  ['SAR', '673f2d0ac7313be7f5a7f829a4ce4dbb'],
  ['SOR', '6f084ed457973837efedc1672ae50435'],
])
