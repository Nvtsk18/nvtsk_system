/* Public training locations. Coordinates represent examples within each area. */
globalThis.NVTrainingMaps = (() => {
  "use strict";
  const trades = {
    pv: {label: "PV-модули", icon: "panel"},
    electric: {label: "Электромонтаж", icon: "electric"}
  };
  const regions = [
    {
      route: "map-osnabrueck", name: "Оснабрюк", displayName: "Osnabrück",
      returnLabel: "На карту Оснабрюка", city: "Osnabrück",
      image: "art/osnabrueck-city.webp", alt: "Улицы и районы Оснабрюка",
      bounds: {west: 7.991, south: 52.246, east: 8.108, north: 52.303},
      sites: [
        {id: "os-pv-house", code: "PV-01", trade: "pv", title: "Жилой дом · 16 модулей", place: "Schinkel", lon: 8.081, lat: 52.282,
          task: "Кровельные крюки (Dachhaken)", modules: 16, roof: "Черепичная крыша", scope: "Разметить стропила, установить крюки и подготовить направляющие для двух рядов модулей."},
        {id: "os-pv-workshop", code: "PV-02", trade: "pv", title: "Мастерская · 24 модуля", place: "Hafen", lon: 8.024, lat: 52.294,
          task: "Укладка PV-модулей", modules: 24, roof: "Плоская крыша", scope: "Разложить два поля модулей по монтажному плану и сфотографировать готовые ряды."},
        {id: "os-lab-flats", code: "ЭЛ-03", trade: "electric", task: "Прокладка кабеля", title: "Дом на 12 квартир", place: "Westerberg", lon: 8.019, lat: 52.283,
          scope: "Два подъезда, по шесть квартир. Электромонтаж квартир, лестничных площадок и подвала."},
        {id: "os-lab-office", code: "ЭЛ-04", trade: "electric", task: "Монтаж освещения", title: "Бюро · 250 м²", place: "Fledder", lon: 8.086, lat: 52.268,
          scope: "Освещение бюро, питание рабочих мест и кабельные трассы в коммерческом помещении."}
      ],
      archived: [
        {id: "os-lab-apartment", trade: "electric", title: "Трёхкомнатная квартира", place: "Innenstadt", scope: "Разводка освещения, розеточных групп и отдельных линий для кухни."},
        {id: "os-lab-house", trade: "electric", title: "Частный дом · 160 м²", place: "Schölerberg", scope: "Электромонтаж жилого дома, распределительный щит и подготовка линий для автоматики."}
      ]
    },
    {
      route: "map-bodensee", name: "Бодензее", displayName: "Bodensee",
      returnLabel: "На карту Бодензее", image: "art/bodensee-pv.webp", alt: "Западная часть озера Бодензее и окрестные города",
      bounds: {west: 8.755, south: 47.627, east: 9.252, north: 47.893},
      sites: [
        {id: "pv-lab-singen", code: "PV-01", trade: "pv", task: "Кровельные крюки (Dachhaken)", title: "Жилой дом · 18 модулей", place: "Singen", lon: 8.841, lat: 47.760,
          modules: 18, roof: "Скатная черепичная крыша", scope: "Монтаж панелей на скатной крыше жилого дома. В объём работ входят крепления, модули и фотоотчёт."},
        {id: "pv-lab-stockach", code: "PV-02", trade: "pv", task: "Укладка PV-модулей", title: "Мастерская · 32 модуля", place: "Stockach", lon: 9.012, lat: 47.851,
          modules: 32, roof: "Плоская крыша", scope: "Монтаж солнечных панелей на плоской крыше мастерской. Бригада сдаёт раскладку и фотографии готовых рядов."},
        {id: "bd-electric-home", code: "ЭЛ-03", trade: "electric", task: "Разводка освещения", title: "Квартира · 3 комнаты", place: "Radolfzell", lon: 8.969, lat: 47.737,
          scope: "Разметить расположение светильников и проложить линии освещения по комнатам."},
        {id: "bd-electric-shop", code: "ЭЛ-04", trade: "electric", task: "Кабельные трассы", title: "Мастерская на берегу", place: "Überlingen", lon: 9.171, lat: 47.769,
          scope: "Установить кабельные лотки и промаркировать линии питания рабочих мест."}
      ],
      archived: [
        {id: "pv-lab-radolfzell", trade: "pv", title: "Гараж · 12 модулей", place: "Radolfzell",
          modules: 12, roof: "Односкатная крыша гаража", scope: "Монтаж панелей на гараже. В карточке объекта можно вести перечень материалов и приложить фотографии."},
        {id: "pv-lab-ueberlingen", trade: "pv", title: "Цех · 48 модулей", place: "Überlingen",
          modules: 48, roof: "Профилированная металлическая кровля", scope: "Монтаж массива панелей на крыше цеха. Работы включают подготовку креплений и приёмку модулей по рядам."}
      ]
    }
  ];

  function forSite(id) {
    return regions.find(region => [...region.sites, ...region.archived].some(site => site.id === id));
  }
  function forRoute(route) {
    return regions.find(region => region.route === route);
  }
  function position(region, site) {
    const {west, south, east, north} = region.bounds;
    const mercator = lat => Math.asinh(Math.tan(lat * Math.PI / 180));
    return {
      x: 100 * (site.lon - west) / (east - west),
      y: 100 * (mercator(north) - mercator(site.lat)) / (mercator(north) - mercator(south))
    };
  }
  function addCases(data, requestedId) {
    if (data.labSeed !== "alpha-v1") throw Error("Учебные объекты доступны только в ALPHA LAB.");
    let next = data;
    for (const region of regions) {
      // Old links can still open their original Case without adding archived pins.
      const sites = region.sites.concat(region.archived.filter(site => site.id === requestedId));
      for (const site of sites) {
        if (next.cases.some(item => item.id === site.id)) continue;
        const area = region.city ? region.city + " · " + site.place : site.place;
        next = NVModel.apply({...next, actor: "lead"}, "case", {
          id: site.id, title: site.title, city: region.city || site.place, price: 0,
          address: area + " (учебная точка)", notes: "ALPHA LAB · " + trades[site.trade].label + ". " + site.scope
        });
        if (site.modules) {
          next = NVModel.apply(next, "pv-tech", {
            caseId: site.id, declaredModules: site.modules, roofType: site.roof,
            dcScope: site.scope, sourcePlan: "Учебный пример ALPHA LAB"
          });
        }
      }
    }
    return next === data ? data : {...next, actor: data.actor};
  }
  return {regions, trades, forSite, forRoute, position, addCases};
})();
