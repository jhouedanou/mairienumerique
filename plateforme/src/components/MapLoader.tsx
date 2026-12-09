"use client";

import dynamic from "next/dynamic";

// Leaflet needs the browser: load the map on the client only.
const IncidentMap = dynamic(() => import("./IncidentMap"), {
  ssr: false,
  loading: () => <div className="map" aria-hidden="true" />,
});

export default IncidentMap;
