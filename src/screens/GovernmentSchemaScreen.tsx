import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Linking, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

type NewsArticle = { title: string; published_at: string; url: string };

import AsyncStorage from '@react-native-async-storage/async-storage';

// Inlined NEWS_API_KEY per user request (do not commit secrets in production)
const NEWS_API_KEY = '1e8d32d747a04548a3437522df61b6fb';

export default function GovernmentSchemaScreen() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [saved, setSaved] = useState<NewsArticle[]>([]);
  const [activeTab, setActiveTab] = useState<'schemes' | 'news' | 'saved'>('news');

  const SAVED_KEY = '@saved_news_v1';
  const loadSaved = async () => {
    try {
      const raw = await AsyncStorage.getItem(SAVED_KEY);
      if (!raw) return setSaved([]);
      const list: NewsArticle[] = JSON.parse(raw);
      setSaved(list || []);
    } catch (e) {
      console.warn('Failed load saved', e);
    }
  };

  const isSaved = (a: NewsArticle) => saved.some((s) => s.url === a.url);

  const toggleSave = async (a: NewsArticle) => {
    try {
      let next: NewsArticle[];
      if (isSaved(a)) {
        next = saved.filter((s) => s.url !== a.url);
      } else {
        next = [a, ...saved];
      }
      setSaved(next);
      await AsyncStorage.setItem(SAVED_KEY, JSON.stringify(next));
    } catch (e) {
      console.error('Failed save', e);
      Alert.alert('Error', 'Failed to update saved news');
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const fetchNews = async () => {
      setLoading(true);
      setError(null);
  try {
  const apiKey = NEWS_API_KEY;
        const endpoint = 'https://api.worldnewsapi.com/search-news';
        const params = new URLSearchParams({
          text: 'farmer OR agriculture OR farming',
          'source-country': 'in',
          language: 'en',
          categories: 'environment,business,science',
          sort: 'publish-time',
          number: '20',
          'api-key': apiKey,
        });

        const url = `${endpoint}?${params.toString()}`;
        const resp = await fetch(url, { signal: controller.signal });
        if (!resp.ok) {
          const txt = await resp.text();
          throw new Error(`HTTP ${resp.status} - ${txt}`);
        }
        const data = await resp.json();

        // The API may return different shapes; normalize to an array safely.
        let list: any[] = [];
        if (Array.isArray(data)) list = data;
        else if (Array.isArray(data.articles)) list = data.articles;
        else if (Array.isArray(data.results)) list = data.results;
        else if (Array.isArray(data.data)) list = data.data;
        else if (data && typeof data === 'object') {
          // Sometimes APIs return an object with numeric keys — try to coerce to array safely
          try {
            list = Object.values(data).filter((v) => v && (Array.isArray(v) || typeof v === 'object')).flat().filter(Boolean);
          } catch (e) {
            list = [];
          }
        }
        const parsed: NewsArticle[] = [];
        if (Array.isArray(list)) {
          for (const it of list) {
          const title = it.title || it.headline || it.description || '';
          const published_at = it.publishedAt || it.published_at || it.pubDate || it.date || '';
          const url = it.url || it.link || it.articleUrl || '';
          if (!title || !url) continue;
          parsed.push({ title, published_at, url });
          // Log clearly
          console.log('[News] Title:', title);
          console.log('[News] Published:', published_at);
          console.log('[News] URL:', url);
          }
        }

  setArticles(parsed);
  // reconcile saved list
  loadSaved();
      } catch (err: any) {
        if (err.name === 'AbortError') return;
        console.error('Failed fetching news', err);
        setError(err.message || 'Failed to fetch news');
      } finally {
        setLoading(false);
      }
    };

    fetchNews();
    return () => controller.abort();
  }, []);

 

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Ionicons name="document-text" size={32} color="#E6F7FF" />
        <Text style={styles.title}>Government Schema</Text>
        <Text style={styles.subtitle}>Farmer & agriculture news 🇮🇳</Text>
      </View>

      {/* Tabs */}
      <View style={{ paddingHorizontal: 8 }}>
        <View style={styles.tabRow}>
          <TouchableOpacity style={[styles.tabButton, activeTab === 'schemes' && styles.tabActive]} onPress={() => setActiveTab('schemes')}>
            <Text style={[styles.tabText, activeTab === 'schemes' && styles.tabTextActive]}>Govt. Schemes</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tabButton, activeTab === 'news' && styles.tabActive]} onPress={() => setActiveTab('news')}>
            <Text style={[styles.tabText, activeTab === 'news' && styles.tabTextActive]}>News</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tabButton, activeTab === 'saved' && styles.tabActive]} onPress={() => setActiveTab('saved')}>
            <Text style={[styles.tabText, activeTab === 'saved' && styles.tabTextActive]}>Saved Posts</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={{ padding: 16 }}>
          {activeTab === 'schemes' && (
            <View>
              <Text style={{ color: '#9FD3FF' }}>Government schemes placeholder (you can add content here later)</Text>
            </View>
          )}

          {activeTab === 'news' && (
            <>
              {loading && <ActivityIndicator size="large" color="#E6F7FF" />}
              {error ? <Text style={{ color: '#fecaca', marginTop: 12 }}>Error: {error}</Text> : null}

              {/* saved teaser removed — saved posts show only under Saved Posts tab */}

              {loading ? null : articles.length === 0 ? (
                <Text style={{ color: '#9FD3FF', marginTop: 12 }}>No news found.</Text>
              ) : (
                articles.map((a, i) => (
                  <View key={`${i}-${a.title}`} style={styles.newsCard}>
                    <View style={[styles.newsRow, { alignItems: 'center', justifyContent: 'space-between' }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', flex: 1 }}>
                        <Text style={styles.newsEmoji}>🌾</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.newsTitle}>{a.title}</Text>
                          <Text style={styles.newsDate}>{a.published_at}</Text>
                        </View>
                      </View>
                      <TouchableOpacity style={styles.pinButton} onPress={() => toggleSave(a)}>
                        <Ionicons name={isSaved(a) ? 'bookmark' : 'bookmark-outline'} size={20} color="#E6F7FF" />
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity style={styles.newsButton} onPress={() => { if (a.url) Linking.openURL(a.url); }}>
                      <Text style={styles.newsButtonText}>Read article 📰</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </>
          )}

          {activeTab === 'saved' && (
            <>
              {saved.length === 0 ? (
                <Text style={{ color: '#9FD3FF' }}>No saved posts yet. Pin articles from the News tab.</Text>
              ) : (
                saved.map((s, idx) => (
                  <View key={`saved-full-${idx}`} style={styles.newsCard}>
                    <View style={[styles.newsRow, { alignItems: 'center' }]}>
                      <Text style={styles.newsEmoji}>📌</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.newsTitle}>{s.title}</Text>
                        <Text style={styles.newsDate}>{s.published_at}</Text>
                      </View>
                      <TouchableOpacity style={styles.pinButton} onPress={() => toggleSave(s)}>
                        <Ionicons name="bookmark" size={20} color="#E6F7FF" />
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity style={[styles.newsButton, { backgroundColor: '#047857' }]} onPress={() => { if (s.url) Linking.openURL(s.url); }}>
                      <Text style={styles.newsButtonText}>Read article 📰</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#E6F7FF',
    marginTop: 12,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#9FD3FF',
  },
  tabRow: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  paddingHorizontal: 12,
  paddingVertical: 12,
  backgroundColor: 'transparent',
  marginHorizontal: -20,
  marginTop: 12,
  marginBottom: 6,
  },
  tabButton: {
  paddingVertical: 8,
  paddingHorizontal: 14,
  borderRadius: 24,
  backgroundColor: '#071837',
  marginHorizontal: 4,
  minWidth: 110,
  alignItems: 'center',
  justifyContent: 'center',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.12,
  shadowRadius: 4,
  elevation: 3,
  },
  tabActive: {
  backgroundColor: '#0ea5a4',
  transform: [{ translateY: -2 }],
  shadowOpacity: 0.24,
  elevation: 6,
  },
  tabText: {
  color: '#9FD3FF',
  fontWeight: '700',
  fontSize: 13,
  },
  tabTextActive: {
  color: '#021427',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#E6F7FF',
    marginBottom: 8,
  },
  newsCard: {
    backgroundColor: '#071837',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#11324a',
    marginBottom: 12,
  },
  newsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  newsEmoji: { fontSize: 22, marginRight: 8 },
  newsTitle: { color: '#E6F7FF', fontWeight: '700' },
  newsDate: { color: '#9FD3FF', fontSize: 12, marginTop: 4 },
  newsButton: { marginTop: 10, alignSelf: 'flex-start', backgroundColor: '#1e40af', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
  newsButtonText: { color: '#E6F7FF', fontWeight: '600' },
  pinButton: { marginLeft: 8, padding: 6 }
});

