[out:json][timeout:120];
(
  way["natural"="coastline"](24.00,-110.55,24.36,-110.08);
  way["highway"]["ref"~"^MEX (1|11)$"](24.00,-110.55,24.36,-110.08);
  way["aeroway"="runway"](24.05,-110.40,24.10,-110.33);
  way["name"="Camino del Pedregal"](24.19,-110.31,24.21,-110.29);
  node["place"="city"]["name"="La Paz"](24.10,-110.40,24.20,-110.25);
);
out geom;
