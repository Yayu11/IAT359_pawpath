// --------------------------------------------------
// Retrieve hourly weather forecast for a planned walk
export async function getWalkWeather(latitude, longitude, date, time) {
  // Validate coordinates
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  if (!date || !time) {
    return null;
  }

  // Retrieve future days (16 days) of hourly weather forecasts
  // Open Meteo API for future weather documentation: https://open-meteo.com/en/docs
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${latitude}&longitude=${longitude}` +
    "&hourly=temperature_2m,weather_code,precipitation_probability" +
    "&timezone=auto" +
    "&forecast_days=16" +
    "&temperature_unit=celsius";

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Unable to retrieve weather forecast.");
  }

  const data = await response.json();

  // Convert the scheduled walking time into the API format
  const forecastTime = `${date}T${time.split(":")[0]}:00`;

  // Find the matching date and hour
  const index = data.hourly?.time?.indexOf(forecastTime) ?? -1;

  // Forecast is outside the available date range
  if (index === -1) {
    return null;
  }

  const temperature = data.hourly.temperature_2m?.[index];

  const code = data.hourly.weather_code?.[index];

  const precipitation = data.hourly.precipitation_probability?.[index] ?? null;

  // Validate returned weather information
  if (!Number.isFinite(temperature) || !Number.isFinite(code)) {
    return null;
  }

  return {
    temperature: Math.round(temperature),
    code,
    precipitation,
    forecastTime,
  };
}

// --------------------------------------------------
// Convert weather codes into readable descriptions
// and corresponding Ionicons
export function getWeatherCondition(code) {
  if (code === 0) {
    return {
      icon: "sunny",
      description: "Clear skies",
    };
  }

  if ([1, 2].includes(code)) {
    return {
      icon: "partly-sunny",
      description: "Partly cloudy",
    };
  }

  if (code === 3) {
    return {
      icon: "cloud",
      description: "Overcast",
    };
  }

  if ([45, 48].includes(code)) {
    return {
      icon: "cloud-outline",
      description: "Foggy",
    };
  }

  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return {
      icon: "rainy",
      description: "Rain or drizzle",
    };
  }

  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return {
      icon: "snow",
      description: "Snow",
    };
  }

  if ([95, 96, 99].includes(code)) {
    return {
      icon: "thunderstorm",
      description: "Thunderstorms",
    };
  }

  return {
    icon: "cloud-outline",
    description: "Unknown conditions",
  };
}
