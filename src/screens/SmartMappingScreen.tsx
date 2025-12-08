import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import * as FileSystem from 'expo-file-system';

type Marker = { state: string; category: string; name: string; lat: number; lon: number };

export default function SmartMappingScreen() {
  const [loading, setLoading] = useState(true);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const tryLoad = async () => {
      setLoading(true);

      // Candidate URLs to fetch the CSV from. The packager may serve files at the root in dev mode.
      const candidates = [
        ((FileSystem as any).documentDirectory || '') + 'India_Agriculture_Locations.csv',
        '/India_Agriculture_Locations.csv',
        'India_Agriculture_Locations.csv',
      ].filter(Boolean);

      let csvText: string | null = null;
      for (const url of candidates) {
        try {
          const docDir = (FileSystem as any).documentDirectory;
          if (docDir && url.startsWith(docDir)) {
            const info = await (FileSystem as any).getInfoAsync(url);
            if (info.exists) {
              csvText = await (FileSystem as any).readAsStringAsync(url);
              break;
            }
          }

          const res = await fetch(url);
          if (res.ok) {
            csvText = await res.text();
            break;
          }
        } catch (e) {
          // ignore
        }
      }

      // If we couldn't load the CSV, still attempt to parse a minimal set from the bundled CSV in repo
      if (!csvText) {
        try {
          // Try reading the CSV file from the app bundle using fetch with relative path
          const res = await fetch('/India_Agriculture_Locations.csv');
          if (res.ok) csvText = await res.text();
        } catch (e) {}
      }

      // Parse CSV to extract available categories and place names (we'll ignore coordinates per request)
      let parsedRows: Marker[] = [];
      try {
        if (csvText) parsedRows = parseCsvToMarkers(csvText);
      } catch (e) { parsedRows = []; }

      // Use provided categories for generated site names (preferred), falling back to CSV categories if available
      const fixedCategories = [
        'FPO Office',
        'Farm Machinery Centre',
        'KVK',
        'Agro Research Institute',
        'Cold Storage',
        'Soil Testing Lab',
        'Mandi',
      ];

      const csvCategories = Array.from(new Set(parsedRows.map(r => r.category).filter(Boolean)));
      const categoriesToUse = fixedCategories.concat(csvCategories.filter(c => !fixedCategories.includes(c)));

      // Build a name pool like 'KVK #12' from categoriesToUse
      const namePool: string[] = [];
      for (const c of categoriesToUse) {
        // create multiple variations to increase pool
        for (let i = 0; i < 6; i++) {
          const id = Math.floor(Math.random() * 999) + 1;
          namePool.push(`${c} #${id}`);
        }
      }

      // Generate N valid random points in approximate India bbox and reverse-geocode to get state names
      const desired = Math.min(150, Math.max(20, Math.floor(namePool.length / 2)));
      const generated: Marker[] = [];

      // India bbox (approx)
      const latMin = 6.5, latMax = 35.5, lonMin = 68.0, lonMax = 97.5;
      const rand = (a: number, b: number) => Math.random() * (b - a) + a;

      // Reverse geocode using Nominatim and return {state, country}
      const reverseGeocodeFull = async (lat: number, lon: number) => {
        try {
          const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`;
          const r = await fetch(url, { headers: { 'User-Agent': 'AgriSmart/1.0 (youremail@example.com)' } });
          if (!r.ok) return { state: 'Unknown', country: 'Unknown' };
          const j = await r.json();
          const addr = j.address || {};
          const state = addr.state || addr.region || addr.county || 'Unknown';
          const country = addr.country || 'Unknown';
          return { state, country };
        } catch (e) {
          return { state: 'Unknown', country: 'Unknown' };
        }
      };

      // We'll attempt to generate candidate points until we have 'desired' valid markers or we exceed attempts
      const maxAttempts = desired * 12;
      let attempts = 0;
      while (generated.length < desired && attempts < maxAttempts) {
        attempts++;
        const lat = rand(latMin, latMax);
        const lon = rand(lonMin, lonMax);
        const name = namePool[Math.floor(Math.random() * namePool.length)];

        // Reverse-geocode immediately to reject ocean points
        const geo = await reverseGeocodeFull(lat, lon);
        // Accept only if country is India (or variants) and a non-Unknown state was found
        if (geo.country && /India/i.test(String(geo.country)) && geo.state && geo.state !== 'Unknown') {
          generated.push({ state: geo.state, category: name.split(' - ')[0] || 'Unknown', name, lat, lon });
        }

        // small delay to respect rate limits
        await new Promise(r => setTimeout(r, 350));
      }

      if (generated.length === 0) {
        setError('Could not generate valid India points; showing fewer sample markers.');
        // fallback: use first few names from namePool and place them at example coords
        const fallbackNames = namePool.slice(0, 3);
        generated.push({ state: 'Tamil Nadu', category: fallbackNames[0]?.split(' - ')[0] || 'Sample', name: fallbackNames[0] || 'Location 1', lat: 11.0, lon: 78.0 });
        generated.push({ state: 'Karnataka', category: fallbackNames[1]?.split(' - ')[0] || 'Sample', name: fallbackNames[1] || 'Location 2', lat: 15.0, lon: 76.0 });
      }

      setMarkers(generated);
      setLoading(false);
    };

    tryLoad();
  }, []);

  const html = buildHtmlForMarkers(markers);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>SmartMapping</Text>
        <Text style={styles.subtitle}>Interactive India map — tap markers for details</Text>
      </View>

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#06b6d4" />
          <Text style={styles.loadingText}>Loading map...</Text>
          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      ) : (
        <WebView
          originWhitelist={["*"]}
          source={{ html }}
          style={styles.webview}
          scalesPageToFit
          javaScriptEnabled
          domStorageEnabled
        />
      )}
    </SafeAreaView>
  );
}

function parseCsvToMarkers(csvText: string): Marker[] {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length <= 1) return [];

  const header = lines[0].split(',').map(h => h.trim().toLowerCase());
  const markers: Marker[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    // Robust split: lat and lon are the last two comma-separated values
    const parts = line.split(',');
    if (parts.length < 5) continue;
    const lon = parts[parts.length - 1];
    const lat = parts[parts.length - 2];
    const state = parts[0];
    const category = parts[1];
    const nameParts = parts.slice(2, parts.length - 2);
    const name = nameParts.join(',').trim();

    const latNum = parseFloat(lat);
    const lonNum = parseFloat(lon);
    if (Number.isNaN(latNum) || Number.isNaN(lonNum)) continue;

    markers.push({ state: state.trim(), category: category.trim(), name, lat: latNum, lon: lonNum });
  }

  return markers;
}

function buildHtmlForMarkers(markers: Marker[]) {
  const markersJson = JSON.stringify(markers);
  // Simple Leaflet HTML template (light theme + default markers)
  return `<!doctype html>
  <html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>html,body,#map{height:100%;margin:0;padding:0;} .popup-name{font-weight:700;}</style>
  </head>
  <body>
    <div id="map"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      const markers = ${markersJson};
      const map = L.map('map').setView([22.0,78.0], 5);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap'
      }).addTo(map);

      markers.forEach(m => {
        try {
          const marker = L.marker([m.lat, m.lon]).addTo(map);
          marker.bindPopup('<div class="popup-name">' + escapeHtml(m.name) + '</div><div>' + escapeHtml(m.category) + '</div><div style="opacity:0.8">' + escapeHtml(m.state) + '</div>');
        } catch(e) {}
      });

      function escapeHtml(s){ return String(s).replace(/[&<>]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c]; }); }
    </script>
  </body>
  </html>`;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  header: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#071837' },
  title: { fontSize: 20, fontWeight: '700', color: '#e6f7ff' },
  subtitle: { color: '#9aa9b8', marginTop: 4 },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: '#9aa9b8', marginTop: 8 },
  errorText: { color: '#fca5a5', marginTop: 8, paddingHorizontal: 12, textAlign: 'center' },
  webview: { flex: 1, backgroundColor: '#000000' },
});

