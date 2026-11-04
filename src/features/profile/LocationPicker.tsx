import { useEffect, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { Search } from "lucide-react";

// Bundlers break Leaflet's default icon URLs. Leaflet also prefixes its own image folder
// via _getIconUrl, so remove that before pointing it at the bundled images.
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl: markerIcon, iconRetinaUrl: markerIcon2x, shadowUrl: markerShadow });

export const KOTA_KINABALU = { lat: 5.9804, lng: 116.0735 };

export interface PickedLocation { lat: number; lng: number; address?: string }

// Clicking on the map moves the pin there.
function ClickToMove({ onPick }: { onPick: (p: PickedLocation) => void }) {
  useMapEvents({ click: e => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

// Keeps the map centred on the pin when it moves.
function FollowPosition({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => { map.setView([lat, lng], Math.max(map.getZoom(), 13)); }, [lat, lng, map]);
  return null;
}

// Map pin plus an address search (OpenStreetMap Nominatim, only on submit: max 1 request/second).
export function LocationPicker({ value, onChange }: { value: { lat?: number; lng?: number }; onChange: (p: PickedLocation) => void }) {
  const lat = value.lat ?? KOTA_KINABALU.lat;
  const lng = value.lng ?? KOTA_KINABALU.lng;
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState("");

  // "Search" button: looks up the typed address and moves the pin to the first match.
  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim() || searching) return;
    setSearching(true); setMessage("");
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=my&q=${encodeURIComponent(query)}`;
      const results: { lat: string; lon: string; display_name: string }[] = await (await fetch(url)).json();
      if (results.length === 0) setMessage("No match found. Try a nearby town, or drag the pin.");
      else onChange({ lat: Number(results[0].lat), lng: Number(results[0].lon), address: results[0].display_name });
    } catch {
      setMessage("Address search is unavailable right now. Drag the pin instead.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="space-y-3">
      <form onSubmit={search} className="flex gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search an address or town in Sabah"
            className="w-full pl-8 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none bg-[#F4F7F6]" />
        </div>
        <button type="submit" disabled={searching} className="px-4 py-2.5 bg-[#2C3E50] hover:bg-[#243342] text-white text-sm font-bold rounded-xl disabled:opacity-50">
          {searching ? "Finding..." : "Find"}
        </button>
      </form>
      {message && <p className="text-xs text-amber-700">{message}</p>}
      <div className="h-64 rounded-xl overflow-hidden border border-gray-200">
        <MapContainer center={[lat, lng]} zoom={13} className="h-full w-full">
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <Marker position={[lat, lng]} draggable
            eventHandlers={{ dragend: e => { const p = (e.target as L.Marker).getLatLng(); onChange({ lat: p.lat, lng: p.lng }); } }} />
          <ClickToMove onPick={onChange} />
          <FollowPosition lat={lat} lng={lng} />
        </MapContainer>
      </div>
      <p className="text-xs text-gray-400">Drag the pin or click the map to mark your yard. Contractors see the distance to their site.</p>
    </div>
  );
}
