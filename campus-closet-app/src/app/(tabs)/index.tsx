import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  TouchableOpacity, 
  FlatList, 
  Image, 
  TextInput,
  Modal,
  RefreshControl,
  ActivityIndicator 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../../lib/supabase';

const SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL+'];
const CONDITIONS = ['New with tags', 'Like new', 'Good condition', 'Fair condition'];

export default function BrowseScreen() {
  const [listings, setListings] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [searching, setSearching] = useState(false);
  const [filterModalVisible, setFilterModalVisible] = useState(false);

  // Price Range States
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  // Core Filter Matrix States
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  const [selectedIntent, setSelectedIntent] = useState<string>('ALL'); // ALL, BUY, or RENT
  const [dbTags, setDbTags] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  // Rental Date Filtering States
  const [neededFromDate, setNeededFromDate] = useState(new Date());
  const [neededToDate, setNeededToDate] = useState(new Date());
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);

  async function fetchListingsData() {
    try {
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) {
        setListings(data);
        const uniqueTags = Array.from(new Set(data.flatMap(item => item.tags || [])));
        setDbTags(uniqueTags.sort((a, b) => a.localeCompare(b)));
      }
    } catch (err: any) {
      console.log('Error fetching listings:', err.message);
    }
  }

  useEffect(() => {
    fetchListingsData();
  }, []);

  // 🤖 AI Semantic Search Mock Runner
  async function executeAISemanticSearch() {
    const cleanQuery = searchQuery.toLowerCase().trim();
    if (!cleanQuery) {
      fetchListingsData();
      return;
    }

    setSearching(true);
    try {
      // Create a mock vector array 
      const queryVectorMock = new Array(1536).fill(0).map(() => Math.random() - 0.5);

      const { data, error } = await supabase.rpc('match_listings_with_filters', {
        query_embedding: queryVectorMock,
        match_threshold: -1.0, // 👈 Dropped to -1.0 temporarily so random testing vectors don't filter out results!
        match_count: 25,
        filter_sizes: selectedSizes,
        filter_conditions: selectedConditions,
        filter_intent: selectedIntent
      });

      if (error) throw error;
      if (data && data.length > 0) {
        setListings(data);
      } else {
        // Fallback to local state cache data if database returns empty matrix bounds
        await fetchListingsData();
      }
    } catch (err: any) {
      console.log('AI Search RPC Error:', err.message);
      fetchListingsData();
    } finally {
      setSearching(false);
    }
  }

  // Monitor filter updates to trigger list updates dynamically
  useEffect(() => {
    if (searchQuery.trim().length > 0) {
      executeAISemanticSearch();
    } else {
      fetchListingsData();
    }
  }, [selectedSizes, selectedConditions, selectedIntent]);

  const onRefresh = async () => {
    setRefreshing(true);
    setSearchQuery('');
    clearAllFilters();
    await fetchListingsData();
    setRefreshing(false);
  };

  const toggleMultiSelect = (item: string, state: string[], setState: React.Dispatch<React.SetStateAction<string[]>>) => {
    if (state.includes(item)) {
      setState(state.filter(x => x !== item));
    } else {
      setState([...state, item]);
    }
  };

  const clearAllFilters = () => {
    setMinPrice('');
    setMaxPrice('');
    setSelectedSizes([]);
    setSelectedConditions([]);
    setSelectedIntent('ALL');
    setSelectedTags([]);
  };

  const formatDate = (date: Date) => {
    return date.toISOString().split('T')[0];
  };

  const isDateFilteringActive = selectedIntent !== 'BUY';

  const handlePriceClean = (text: string, setPriceFn: (val: string) => void) => {
    const sanitized = text.replace(/[^0-9.]/g, '');
    if ((sanitized.match(/\./g) || []).length > 1) return;
    setPriceFn(sanitized);
  };

  // 🎛️ Master Client Filter Application Layer
  const filteredListings = listings.filter(item => {
    const matchesTag = selectedTags.length === 0 || item.tags?.some((t: string) => selectedTags.includes(t));
    
    // Price Boundary Matching Calculations
    let matchesPriceBounds = true;
    const min = minPrice ? parseFloat(minPrice) : 0;
    const max = maxPrice ? parseFloat(maxPrice) : Infinity;
    const priceToCompare = selectedIntent === 'RENT' ? item.rental_price : (item.sale_price || item.rental_price);

    if (priceToCompare !== null && priceToCompare !== undefined) {
      matchesPriceBounds = priceToCompare >= min && priceToCompare <= max;
    }

    // Date Window Verification Checking
    let matchesDates = true;
    if (isDateFilteringActive && (item.intent_type === 'RENT' || item.intent_type === 'BOTH')) {
      const isAlwaysAvailable = item.available_all_days !== false; 
      if (!isAlwaysAvailable && item.available_from && item.available_to) {
        const itemStart = new Date(item.available_from);
        const itemEnd = new Date(item.available_to);
        matchesDates = neededFromDate >= itemStart && neededToDate <= itemEnd;
      }
    }

    // 🔍 Smart Fallback Keyword Filter: Splits phrases like "cozy fall vintage" into individual word tokens
    const cleanText = searchQuery.toLowerCase().trim();
    let matchesKeywordFallback = true;
    if (cleanText) {
      const searchWords = cleanText.split(/\s+/);
      // Ensure EVERY word typed matches either the title, description, or individual category tags array
      matchesKeywordFallback = searchWords.every(word => 
        item.title?.toLowerCase().includes(word) ||
        item.brand?.toLowerCase().includes(word) ||
        item.tags?.some((t: string) => t.toLowerCase().includes(word))
      );
    }

    return matchesTag && matchesPriceBounds && matchesDates && matchesKeywordFallback;
  });

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top']}>
      <FlatList
        data={filteredListings}
        keyExtractor={(item) => item.id.toString()}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1A1A1A" />}
        
        ListHeaderComponent={
          <View style={styles.headerContainer}>
            <Text style={styles.headerTitle}>Explore Closets</Text>
            <Text style={styles.headerSubtitle}>Find styles from classmates nearby</Text>

            {/* Search Input Bar Wrapper */}
            <View style={styles.searchBarRow}>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search for an outfit, style, or vibe..."
                  placeholderTextColor="#999"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  onSubmitEditing={executeAISemanticSearch}
                  returnKeyType="search"
                />
                {searching && <ActivityIndicator size="small" color="#1A1A1A" style={styles.searchLoader} />}
              </View>
              
              <TouchableOpacity style={styles.filterTriggerButton} onPress={() => setFilterModalVisible(true)}>
                <View style={styles.sliderIconContainer}>
                  <View style={styles.sliderRow}><View style={[styles.sliderLine, { width: '40%' }]} /><View style={styles.sliderDot} /><View style={[styles.sliderLine, { width: '40%' }]} /></View>
                  <View style={styles.sliderRow}><View style={[styles.sliderLine, { width: '20%' }]} /><View style={styles.sliderDot} /><View style={[styles.sliderLine, { width: '60%' }]} /></View>
                  <View style={styles.sliderRow}><View style={[styles.sliderLine, { width: '60%' }]} /><View style={styles.sliderDot} /><View style={[styles.sliderLine, { width: '20%' }]} /></View>
                </View>
              </TouchableOpacity>
            </View>

            {/* Clear Filter Badges Row */}
            {(selectedSizes.length > 0 || selectedConditions.length > 0 || selectedIntent !== 'ALL' || selectedTags.length > 0 || minPrice || maxPrice) && (
              <View style={styles.activeFiltersIndicatorRow}>
                <Text style={styles.activeFiltersLabel}>Filters Active</Text>
                <TouchableOpacity onPress={clearAllFilters}><Text style={styles.clearFiltersTextLink}>Clear All</Text></TouchableOpacity>
              </View>
            )}
          </View>
        }
        
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card}>
            {item.images && item.images[0] && item.images[0].startsWith('http') ? (
              <Image source={{ uri: item.images[0] }} style={styles.cardImage} />
            ) : (
              <View style={styles.imagePlaceholder}><Text style={{ fontSize: 32 }}>👗</Text></View>
            )}
            <View style={styles.sizeBadge}><Text style={styles.sizeBadgeText}>{item.size}</Text></View>
            <View style={styles.cardDetails}>
              {item.sale_price && <Text style={styles.priceText}>${item.sale_price}</Text>}
              {item.rental_price && <Text style={styles.rentText}>Rent: ${item.rental_price}/day</Text>}
              <Text style={styles.conditionText}>{item.condition}</Text>
              <Text style={styles.titleText} numberOfLines={1}>{item.title}</Text>
            </View>
          </TouchableOpacity>
        )}
      />

      {/* Advanced Filters Modal Sheet */}
      <Modal animationType="slide" transparent={true} visible={filterModalVisible} onRequestClose={() => setFilterModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheetContainer}>
            
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalHeaderTitle}>Filters</Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <Text style={styles.modalCloseButtonText}>Done</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScrollBody}>
              
              {/* Price Boundaries Input Row */}
              <Text style={styles.filterSectionLabel}>Price Range</Text>
              <View style={styles.pricingRow}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <TextInput 
                    style={styles.inputCapsule} 
                    placeholder="Min ($)" 
                    placeholderTextColor="#999" 
                    keyboardType="decimal-pad" 
                    value={minPrice} 
                    onChangeText={(t) => handlePriceClean(t, setMinPrice)} 
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <TextInput 
                    style={styles.inputCapsule} 
                    placeholder="Max ($)" 
                    placeholderTextColor="#999" 
                    keyboardType="decimal-pad" 
                    value={maxPrice} 
                    onChangeText={(t) => handlePriceClean(t, setMaxPrice)} // 🧼 Fixed template tracking syntax bug
                  />
                </View>
              </View>

              {/* Intent Type Options Row */}
              <Text style={styles.filterSectionLabel}>Intent</Text>
              <View style={styles.pillRowGrid}>
                {['BUY', 'RENT'].map(type => {
                  const isSelected = selectedIntent === type;
                  return (
                    <TouchableOpacity key={type} style={[styles.pillChip, isSelected && styles.pillChipActive]} onPress={() => setSelectedIntent(selectedIntent === type ? 'ALL' : type)}>
                      <Text style={[styles.pillChipText, isSelected && styles.pillChipTextActive]}>
                        {type === 'BUY' ? 'Buy Only' : 'Rent Only'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Rental Availability Sub-Section */}
              <Text style={[styles.filterSectionLabel, selectedIntent === 'BUY' && styles.disabledText]}>
                Rental Availability
              </Text>
              <View style={[styles.pricingRow, selectedIntent === 'BUY' && styles.disabledContainer]} pointerEvents={selectedIntent === 'BUY' ? 'none' : 'auto'}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.subLabel}>Need From</Text>
                  <TouchableOpacity style={styles.dateSelectorInputButton} onPress={() => setShowFromPicker(true)}>
                    <Text style={styles.dateSelectorText}>{formatDate(neededFromDate)}</Text>
                  </TouchableOpacity>
                  {showFromPicker && (
                    <DateTimePicker value={neededFromDate} mode="date" display="default" minimumDate={new Date()} onChange={(event, date) => {
                      setShowFromPicker(false);
                      if (date) setNeededFromDate(date);
                    }} />
                  )}
                </View>

                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={styles.subLabel}>Need Until</Text>
                  <TouchableOpacity style={styles.dateSelectorInputButton} onPress={() => setShowToPicker(true)}>
                    <Text style={styles.dateSelectorText}>{formatDate(neededToDate)}</Text>
                  </TouchableOpacity>
                  {showToPicker && (
                    <DateTimePicker value={neededToDate} mode="date" display="default" minimumDate={neededFromDate} onChange={(event, date) => {
                      setShowToPicker(false);
                      if (date) setNeededToDate(date);
                    }} />
                  )}
                </View>
              </View>

              {/* Sizing Toggles Box */}
              <Text style={styles.filterSectionLabel}>Sizes</Text>
              <View style={styles.pillRowGrid}>
                {SIZES.map(s => {
                  const isSelected = selectedSizes.includes(s);
                  return (
                    <TouchableOpacity key={s} style={[styles.pillChip, isSelected && styles.pillChipActive]} onPress={() => toggleMultiSelect(s, selectedSizes, setSelectedSizes)}>
                      <Text style={[styles.pillChipText, isSelected && styles.pillChipTextActive]}>{s}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Garment Conditions Box */}
              <Text style={styles.filterSectionLabel}>Condition</Text>
              <View style={styles.pillRowGrid}>
                {CONDITIONS.map(c => {
                  const isSelected = selectedConditions.includes(c);
                  return (
                    <TouchableOpacity key={c} style={[styles.pillChip, isSelected && styles.pillChipActive]} onPress={() => toggleMultiSelect(c, selectedConditions, setSelectedConditions)}>
                      <Text style={[styles.pillChipText, isSelected && styles.pillChipTextActive]}>{c}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Generated Database Tags Section */}
              <Text style={styles.filterSectionLabel}>Category Tags</Text>
              <View style={styles.pillRowGrid}>
                {dbTags.map(t => {
                  const isSelected = selectedTags.includes(t);
                  return (
                    <TouchableOpacity key={t} style={[styles.pillChip, isSelected && styles.pillChipActive]} onPress={() => toggleMultiSelect(t, selectedTags, setSelectedTags)}>
                      <Text style={[styles.pillChipText, isSelected && styles.pillChipTextActive]}>{t}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContainer: { paddingBottom: 40 },
  headerContainer: { paddingHorizontal: 20, paddingTop: 10, backgroundColor: '#FFFFFF' },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#1A1A1A', letterSpacing: -0.5 },
  headerSubtitle: { fontSize: 14, color: '#666666', marginTop: 4, marginBottom: 15 },
  subLabel: { fontSize: 11, fontWeight: '700', color: '#666666', marginBottom: 6 },
  
  searchBarRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  inputWrapper: { flex: 1, position: 'relative' },
  searchInput: { height: 48, borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 24, paddingHorizontal: 20, paddingRight: 45, fontSize: 15, color: '#1A1A1A', backgroundColor: '#FAFAFA' },
  searchLoader: { position: 'absolute', right: 16, top: 14 },
  
  filterTriggerButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#1A1A1A', marginLeft: 10, justifyContent: 'center', alignItems: 'center' },
  sliderIconContainer: { width: 20, height: 16, justifyContent: 'space-between' },
  sliderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  sliderLine: { height: 2, backgroundColor: '#FFFFFF', borderRadius: 1 },
  sliderDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF' },

  activeFiltersIndicatorRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingHorizontal: 4 },
  activeFiltersLabel: { fontSize: 12, fontWeight: '700', color: '#1A1A1A' },
  clearFiltersTextLink: { fontSize: 12, fontWeight: '600', color: '#666', textDecorationLine: 'underline' },

  gridRow: { justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 16 },
  card: { flex: 0.48, backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E5E5E5', overflow: 'hidden', position: 'relative' },
  cardImage: { width: '100%', height: 160, backgroundColor: '#FAFAFA' },
  imagePlaceholder: { width: '100%', height: 160, backgroundColor: '#FAFAFA', justifyContent: 'center', alignItems: 'center' },
  sizeBadge: { position: 'absolute', top: 10, left: 10, backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  sizeBadgeText: { fontSize: 11, fontWeight: '700', color: '#1A1A1A' },
  cardDetails: { padding: 12 },
  priceText: { fontSize: 16, fontWeight: '700', color: '#1A1A1A' },
  rentText: { fontSize: 12, fontWeight: '600', color: '#666666', marginTop: 2 },
  conditionText: { fontSize: 10, fontWeight: '500', color: '#999999', marginTop: 2, textTransform: 'uppercase' },
  titleText: { fontSize: 13, fontWeight: '500', color: '#333333', marginTop: 4 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheetContainer: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 30, borderTopRightRadius: 30, height: '75%', paddingHorizontal: 20, paddingTop: 20 },
  modalHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 15, borderBottomWidth: 1, borderColor: '#F0F0F0' },
  modalHeaderTitle: { fontSize: 20, fontWeight: '800', color: '#1A1A1A' },
  modalCloseButtonText: { fontSize: 16, fontWeight: '700', color: '#1A1A1A' },
  modalScrollBody: { paddingTop: 15, paddingBottom: 60 },
  filterSectionLabel: { fontSize: 14, fontWeight: '700', color: '#1A1A1A', marginTop: 15, marginBottom: 10 },
  
  inputCapsule: { height: 44, borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 22, paddingHorizontal: 16, fontSize: 14, color: '#1A1A1A', backgroundColor: '#FAFAFA' },

  pillRowGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  pillChip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#FAFAFA', borderWidth: 1, borderColor: '#E5E5E5', marginRight: 6, marginBottom: 8 },
  pillChipActive: { backgroundColor: '#1A1A1A', borderColor: '#1A1A1A' },
  pillChipText: { fontSize: 13, fontWeight: '600', color: '#666666' },
  pillChipTextActive: { color: '#FFFFFF' },

  disabledText: { color: '#BBBBBB' },
  disabledContainer: { opacity: 0.4 },

  dateSelectorInputButton: { height: 44, borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 22, backgroundColor: '#FFFFFF', justifyContent: 'center', paddingHorizontal: 16 },
  dateSelectorText: { fontSize: 13, color: '#1A1A1A', fontWeight: '600' },
  pricingRow: { flexDirection: 'row', justifyContent: 'space-between' }
});