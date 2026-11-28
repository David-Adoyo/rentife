/** Room-by-room inspection checklists (masterplan §7.10). */
export const TEMPLATES: Record<string, { label: string; rooms: Record<string, string[]> }> = {
  bedsitter: { label: "Bedsitter", rooms: {
    "Main room": ["Walls and paint", "Floor", "Ceiling", "Windows and glass", "Door and lock", "Lights and sockets"],
    Kitchenette: ["Sink and tap", "Counter", "Cabinets"], Bathroom: ["Toilet", "Shower", "Basin", "Tiles"], General: ["Keys handed over", "Meters (note readings)"] } },
  "1br": { label: "1 bedroom", rooms: {
    "Living room": ["Walls and paint", "Floor", "Ceiling", "Windows and glass", "Front door and lock", "Lights and sockets"],
    Bedroom: ["Walls and paint", "Floor", "Windows", "Wardrobe", "Lights and sockets"], Kitchen: ["Sink and tap", "Counter", "Cabinets", "Cooker point"],
    Bathroom: ["Toilet", "Shower", "Basin", "Tiles", "Water heater"], General: ["Keys handed over", "Meters (note readings)"] } },
  "2br": { label: "2 bedrooms", rooms: {
    "Living room": ["Walls and paint", "Floor", "Ceiling", "Windows and glass", "Front door and lock", "Lights and sockets"],
    "Bedroom 1": ["Walls and paint", "Floor", "Windows", "Wardrobe", "Lights and sockets"], "Bedroom 2": ["Walls and paint", "Floor", "Windows", "Wardrobe", "Lights and sockets"],
    Kitchen: ["Sink and tap", "Counter", "Cabinets", "Cooker point"], Bathroom: ["Toilet", "Shower", "Basin", "Tiles", "Water heater"], General: ["Keys handed over", "Meters (note readings)"] } },
  shop: { label: "Shop", rooms: { "Shop floor": ["Walls", "Floor", "Shutter / door", "Lights and sockets", "Signage fixings"], Utilities: ["Water point", "Power and meter"], General: ["Keys handed over"] } },
};
export const templateFor = (unitType: string) => (unitType === "bedsitter" || unitType === "studio" ? "bedsitter" : unitType === "2br" || unitType === "3br" || unitType === "4br+" ? "2br" : unitType === "shop" || unitType === "office" ? "shop" : "1br");
export const itemsOf = (template: string) => Object.entries(TEMPLATES[template]?.rooms ?? TEMPLATES["1br"].rooms)
  .flatMap(([room, items]) => items.map((item) => ({ key: `${room}-${item}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"), room, item })));
export const CONDITIONS = [["good", "Good"], ["fair", "Fair"], ["poor", "Poor / damaged"], ["missing", "Missing"]] as const;
