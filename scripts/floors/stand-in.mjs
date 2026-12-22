// What the outside services answer in a measure: fixed values, the real answers' shape. Pure.
//   Open Food Facts: a product for any code (its name carries the code, so two codes are two foods)
//   Open-Meteo: the hours of the days asked, the air, a place for any city
const HOURS = 24;

/** The hourly block of Open-Meteo for the days `from`…`to`, one value a field. */
export function hourly(from, to, fields) {
  const time = [];
  for (
    let d = Date.parse(from + "T00:00:00Z");
    d <= Date.parse(to + "T00:00:00Z");
    d += 864e5
  )
    for (let h = 0; h < HOURS; h++)
      time.push(new Date(d + h * 36e5).toISOString().slice(0, 16));
  return {
    time,
    ...Object.fromEntries(fields.map((f) => [f, time.map((_, i) => i % 24)])),
  };
}

/** `{ status, body }` for an address this app asks; 404 for any other. */
export function standIn(url) {
  const u = new URL(url);
  const code = /\/api\/v2\/product\/(\d+)\.json$/.exec(u.pathname)?.[1];
  if (u.hostname === "world.openfoodfacts.org" && code)
    return {
      status: 200,
      body: {
        status: 1,
        product: {
          product_name_it: "Misura " + code,
          brands: "Marca " + code,
          quantity: "500 g",
          nova_group: 1,
          nutriments: {
            "energy-kcal_100g": 350,
            proteins_100g: 12,
            carbohydrates_100g: 70,
            sugars_100g: 3,
            fat_100g: 2,
            "saturated-fat_100g": 0.5,
            fiber_100g: 4,
            salt_100g: 0.1,
          },
        },
      },
    };
  if (u.hostname === "geocoding-api.open-meteo.com")
    return {
      status: 200,
      body: {
        results: [{ name: u.searchParams.get("name"), latitude: 41.9, longitude: 12.5 }],
      },
    };
  if (u.hostname.endsWith("open-meteo.com")) {
    const [from, to] = [u.searchParams.get("start_date"), u.searchParams.get("end_date")];
    const h = hourly(from, to, (u.searchParams.get("hourly") ?? "").split(","));
    const days = [...new Set(h.time.map((t) => t.slice(0, 10)))];
    return {
      status: 200,
      body: {
        hourly: h,
        daily: {
          time: days,
          sunrise: days.map((d) => d + "T07:00"),
          sunset: days.map((d) => d + "T17:00"),
        },
      },
    };
  }
  return { status: 404, body: { status: 0 } };
}
