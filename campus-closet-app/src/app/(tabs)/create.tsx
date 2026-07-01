import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  ActivityIndicator, 
  Image,
  Switch,
  Alert 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../../lib/supabase';

const INCLUSIVE_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL+'];
const CONDITION_OPTIONS = ['New with tags', 'Like new', 'Good condition', 'Fair condition'];

export default function UploadScreen() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [size, setSize] = useState('M');
  const [condition, setCondition] = useState('Good condition');
  const [intent, setIntent] = useState<'BUY' | 'RENT' | 'BOTH'>('BUY');
  const [salePrice, setSalePrice] = useState('');
  const [rentalPrice, setRentalPrice] = useState('');
  
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [dbTags, setDbTags] = useState<string[]>([]); 
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  
  const [availableAllDays, setAvailableAllDays] = useState(true);
  const [fromDate, setFromDate] = useState(new Date());
  const [toDate, setToDate] = useState(new Date());
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);
  
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function fetchExistingTags() {
      try {
        const { data, error } = await supabase
          .from('listings')
          .select('tags')
          .not('tags', 'is', null);
        
        if (error) throw error;
        
        if (data) {
          const allTags = data.flatMap(item => item.tags || []);
          const uniqueTags = Array.from(new Set(allTags));
          setDbTags(uniqueTags.length > 0 ? uniqueTags : [
            'Casual', 'Formal', 'Cozy', 'Vintage', 'Designer', 'Streetwear', 'Dresses', 'Jackets'
          ]);
        }
      } catch (err: any) {
        console.log('Error fetching tags:', err.message);
      }
    }
    fetchExistingTags();
  }, []);

  const handleSalePriceChange = (text: string) => {
    const sanitized = text.replace(/[^0-9.]/g, '');
    if ((sanitized.match(/\./g) || []).length > 1) return;
    setSalePrice(parseFloat(sanitized) > 9999 ? '9999' : sanitized);
  };

  const handleRentalPriceChange = (text: string) => {
    const sanitized = text.replace(/[^0-9.]/g, '');
    if ((sanitized.match(/\./g) || []).length > 1) return;
    setRentalPrice(parseFloat(sanitized) > 9999 ? '9999' : sanitized);
  };

  async function pickImageFromRoll() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Access required to upload photos!');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 4,
      quality: 0.8,
    });
    if (!result.canceled) {
      setSelectedImages([...selectedImages, ...result.assets.map(asset => asset.uri)]);
    }
  }

  function toggleTagSelection(tag: string) {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter(t => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  }

  const formatDate = (date: Date) => {
    return date.toISOString().split('T')[0];
  };

  async function handleCreateListing() {
    if (!title.trim() || !description.trim()) {
      Alert.alert('Missing Info', 'Please fill name and description.');
      return;
    }
    if (selectedImages.length === 0) {
      Alert.alert('Photos Required', 'Please add at least one item photo.');
      return;
    }

    setSubmitting(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      let activeUserId = userData?.user?.id;

      if (!activeUserId) {
        const { data: fallbackUsers } = await supabase.from('listings').select('user_id').limit(1);
        if (fallbackUsers && fallbackUsers.length > 0) activeUserId = fallbackUsers[0].user_id;
      }

      const { error } = await supabase.from('listings').insert([
        {
          user_id: activeUserId,
          title: title.trim(),
          brand: description.trim(),
          size: size,
          condition: condition,
          intent_type: intent,
          campus_id: 'UT_AUSTIN',
          sale_price: salePrice ? parseFloat(salePrice) : null,
          rental_price: rentalPrice ? parseFloat(rentalPrice) : null,
          images: selectedImages,
          tags: selectedTags
        }
      ]);

      if (error) throw error;
      Alert.alert('✨ Listing Completed!', 'Your item is live!', [
        {
          text: 'Great',
          onPress: () => {
            setTitle('');
            setDescription('');
            setSize('M');
            setCondition('Good condition');
            setSalePrice('');
            setRentalPrice('');
            setSelectedImages([]);
            setSelectedTags([]);
            setAvailableAllDays(true);
          }
        }
      ]);
    } catch (err: any) {
      Alert.alert('Submission Error', err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={true} keyboardShouldPersistTaps="handled">
        <Text style={styles.headerTitle}>List Item</Text>
        <Text style={styles.headerSubtitle}>Clean out your closet or list items for rental</Text>

        {/* Item Photos */}
        <Text style={styles.label}>Item Photos *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mediaContainerRow}>
          <TouchableOpacity style={styles.mediaAddBox} onPress={pickImageFromRoll}>
            <Text style={styles.mediaAddIcon}>+</Text>
            <Text style={styles.mediaAddText}>Add Photo</Text>
          </TouchableOpacity>
          {selectedImages.map((uri, idx) => (
            <View key={idx} style={styles.imagePreviewWrapper}>
              <Image source={{ uri }} style={styles.imagePreviewBlob} />
              <TouchableOpacity style={styles.removeBadge} onPress={() => setSelectedImages(selectedImages.filter(item => item !== uri))}>
                <Text style={styles.removeBadgeText}>×</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>

        {/* Item Name */}
        <Text style={styles.label}>Item Name *</Text>
        <TextInput style={styles.input} placeholder="e.g., Silk Slip Semi-Formal Dress" placeholderTextColor="#999" value={title} onChangeText={setTitle} />

        {/* Description */}
        <Text style={styles.label}>Description *</Text>
        <TextInput style={[styles.input, styles.textArea]} placeholder="Describe fit, materials, or campus pickup info..." placeholderTextColor="#999" multiline numberOfLines={3} value={description} onChangeText={setDescription} />

        {/* Size Selection */}
        <Text style={styles.label}>Size *</Text>
        <View style={styles.row}>
          {INCLUSIVE_SIZES.map((s) => (
            <TouchableOpacity key={s} style={[styles.selectorButton, size === s && styles.selectorActive]} onPress={() => setSize(s)}>
              <Text style={[styles.selectorText, size === s && styles.selectorTextActive]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Condition Selection */}
        <Text style={styles.label}>Condition *</Text>
        <View style={styles.row}>
          {CONDITION_OPTIONS.map((opt) => (
            <TouchableOpacity key={opt} style={[styles.selectorButton, condition === opt && styles.selectorActive]} onPress={() => setCondition(opt)}>
              <Text style={[styles.selectorText, condition === opt && styles.selectorTextActive]}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Style Categories & Tags from Supabase */}
        <Text style={styles.label}>Category Tags *</Text>
        <View style={styles.row}>
          {dbTags.map((tag) => {
            const isSelected = selectedTags.includes(tag);
            return (
              <TouchableOpacity key={tag} style={[styles.tagChip, isSelected && styles.tagChipActive]} onPress={() => toggleTagSelection(tag)}>
                <Text style={[styles.tagChipText, isSelected && styles.tagChipTextActive]}>{isSelected ? `✓ ${tag}` : tag}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Intent Selector */}
        <Text style={styles.label}>Intent *</Text>
        <View style={styles.row}>
          {(['BUY', 'RENT', 'BOTH'] as const).map((type) => (
            <TouchableOpacity key={type} style={[styles.intentButton, intent === type && styles.intentActive]} onPress={() => setIntent(type)}>
              <Text style={[styles.selectorText, intent === type && styles.selectorTextActive]}>
                {type === 'BOTH' ? 'Rent & Sell' : type === 'RENT' ? 'Rent Only' : 'Sell Only'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Pricing Fields */}
        <View style={styles.pricingRow}>
          {(intent === 'BUY' || intent === 'BOTH') && (
            <View style={{ flex: 1, marginRight: intent === 'BOTH' ? 10 : 0 }}>
              <Text style={styles.label}>Price ($) *</Text>
              <TextInput style={styles.input} placeholder="0.00" placeholderTextColor="#999" keyboardType="decimal-pad" value={salePrice} onChangeText={handleSalePriceChange} />
            </View>
          )}
          {(intent === 'RENT' || intent === 'BOTH') && (
            <View style={{ flex: 1, marginLeft: intent === 'BOTH' ? 10 : 0 }}>
              <Text style={styles.label}>Rental Price ($/day) *</Text>
              <TextInput style={styles.input} placeholder="0.00" placeholderTextColor="#999" keyboardType="decimal-pad" value={rentalPrice} onChangeText={handleRentalPriceChange} />
            </View>
          )}
        </View>

        {/* Rental Availability Card */}
        {(intent === 'RENT' || intent === 'BOTH') && (
          <View style={styles.calendarCard}>
            <View style={styles.switchRow}>
              <Text style={styles.calendarCardTitle}>Available All Days</Text>
              <Switch value={availableAllDays} onValueChange={setAvailableAllDays} trackColor={{ false: '#E5E5E5', true: '#1A1A1A' }} thumbColor="#FFFFFF" />
            </View>
            
            {!availableAllDays && (
              <View style={[styles.pricingRow, { marginTop: 15 }]}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.subLabel}>Available From</Text>
                  <TouchableOpacity style={styles.dateSelectorInputButton} onPress={() => setShowFromPicker(true)}>
                    <Text style={styles.dateSelectorText}>{formatDate(fromDate)}</Text>
                  </TouchableOpacity>
                  {showFromPicker && (
                    <DateTimePicker value={fromDate} mode="date" display="default" minimumDate={new Date()} onChange={(event, date) => {
                      setShowFromPicker(false);
                      if (date) setFromDate(date);
                    }} />
                  )}
                </View>

                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={styles.subLabel}>Available To</Text>
                  <TouchableOpacity style={styles.dateSelectorInputButton} onPress={() => setShowToPicker(true)}>
                    <Text style={styles.dateSelectorText}>{formatDate(toDate)}</Text>
                  </TouchableOpacity>
                  {showToPicker && (
                    <DateTimePicker value={toDate} mode="date" display="default" minimumDate={fromDate} onChange={(event, date) => {
                      setShowToPicker(false);
                      if (date) setToDate(date);
                    }} />
                  )}
                </View>
              </View>
            )}
          </View>
        )}

        {/* 🔄 Button is now at the very end of the content scroll view, ending the page */}
        <TouchableOpacity style={styles.submitButton} onPress={handleCreateListing} disabled={submitting}>
          {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.submitButtonText}>Publish to Marketplace</Text>}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollView: { flex: 1 },
  contentContainer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 50 }, // Standard closing area padding
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#1A1A1A', letterSpacing: -0.5 },
  headerSubtitle: { fontSize: 14, color: '#666666', marginTop: 4, marginBottom: 5 },
  label: { fontSize: 14, fontWeight: '600', color: '#1A1A1A', marginBottom: 8, marginTop: 8 },
  subLabel: { fontSize: 12, fontWeight: '600', color: '#666', marginBottom: 6 },
  
  input: { height: 50, borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 25, paddingHorizontal: 20, fontSize: 15, color: '#1A1A1A', backgroundColor: '#FAFAFA', marginBottom: 12 },
  textArea: { height: 95, paddingTop: 14, borderRadius: 18, textAlignVertical: 'top' },
  row: { flexDirection: 'row', marginBottom: 12, flexWrap: 'wrap' },
  pricingRow: { flexDirection: 'row', justifyContent: 'space-between' },
  
  mediaContainerRow: { flexDirection: 'row', marginBottom: 10 },
  mediaAddBox: { width: 90, height: 90, borderRadius: 25, borderWidth: 1, borderColor: '#D0D0D0', borderStyle: 'dashed', backgroundColor: '#FAFAFA', justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  mediaAddIcon: { fontSize: 24, color: '#666', fontWeight: '300' },
  mediaAddText: { fontSize: 11, color: '#666', fontWeight: '500', marginTop: 2 },
  imagePreviewWrapper: { width: 90, height: 90, borderRadius: 25, marginRight: 10, position: 'relative' },
  imagePreviewBlob: { width: '100%', height: '100%', borderRadius: 25 },
  removeBadge: { position: 'absolute', top: -5, right: -5, backgroundColor: 'rgba(0,0,0,0.6)', width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  removeBadgeText: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginTop: -2 },

  tagChip: { paddingVertical: 8, paddingHorizontal: 16, borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 25, marginRight: 6, marginBottom: 8, backgroundColor: '#FAFAFA' },
  tagChipActive: { borderColor: '#1A1A1A', backgroundColor: '#1A1A1A' },
  tagChipText: { fontSize: 13, fontWeight: '500', color: '#555' },
  tagChipTextActive: { color: '#FFFFFF', fontWeight: '600' },

  selectorButton: { paddingVertical: 10, paddingHorizontal: 18, borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 25, marginRight: 8, marginBottom: 8, backgroundColor: '#FAFAFA' },
  selectorActive: { borderColor: '#1A1A1A', backgroundColor: '#1A1A1A' },
  selectorText: { fontSize: 14, fontWeight: '600', color: '#555' },
  selectorTextActive: { color: '#FFFFFF' },
  
  intentButton: { flex: 1, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 25, marginRight: 6, backgroundColor: '#FAFAFA' },
  intentActive: { borderColor: '#1A1A1A', backgroundColor: '#1A1A1A' },
  
  calendarCard: { backgroundColor: '#FAFAFA', borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 25, padding: 16, marginTop: 10, marginBottom: 12 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  calendarCardTitle: { fontSize: 14, fontWeight: '600', color: '#1A1A1A' },
  dateSelectorInputButton: { height: 46, borderWidth: 1, borderColor: '#D5D5D5', borderRadius: 23, backgroundColor: '#FFFFFF', justifyContent: 'center', paddingHorizontal: 16 },
  dateSelectorText: { fontSize: 14, color: '#1A1A1A', fontWeight: '500' },

  // 🔄 Button is styled off-black and integrated inside scroll view tree
  submitButton: { backgroundColor: '#1A1A1A', height: 54, borderRadius: 27, justifyContent: 'center', alignItems: 'center', marginTop: 25, marginBottom: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 6, elevation: 3 },
  submitButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});