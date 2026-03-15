import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  TextInput,
  Alert,
  ScrollView,
  StyleSheet,
  StatusBar,
  Modal,
  Animated,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';


const C = {
  bg:        '#F4F7FF',
  surface:   '#FFFFFF',
  card:      '#FFFFFF',
  cardBor:   '#E2E6F0',
  accent:    '#3B82F6',
  accentSoft:'#3B82F620',
  blue:      '#0B79D0',
  blueSoft:  '#0B79D020',
  green:     '#22C55E',
  greenSoft: '#22C55E20',
  red:       '#EF4444',
  redSoft:   '#EF444420',
  yellow:    '#F59E0B',
  textPri:   '#0F172A',
  textSec:   '#475569',
  textMuted: '#94A3B8',
  white:     '#FFFFFF',
};


const fmt = (dateStr) => {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
};

const calcPenalty = (dueDateStr) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDateStr);
  due.setHours(0, 0, 0, 0);
  if (today <= due) return 0;
  const diff = Math.floor((today - due) / (1000 * 60 * 60 * 24));
  return diff * 2;
};

const isOverdue = (dueDateStr) => calcPenalty(dueDateStr) > 0;



const StatCard = ({ label, value, color, icon }) => (
  <View style={[styles.statCard, { borderColor: color + '40' }]}>
    <Text style={styles.statIcon}>{icon}</Text>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const Badge = ({ text, color, bg }) => (
  <View style={[styles.badge, { backgroundColor: bg }]}>
    <Text style={[styles.badgeText, { color }]}>{text}</Text>
  </View>
);

const SectionHeader = ({ title, count }) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {count !== undefined && (
      <View style={styles.sectionCount}>
        <Text style={styles.sectionCountText}>{count}</Text>
      </View>
    )}
  </View>
);


export default function App() {
  const [cds, setCds] = useState([]);
  const [borrowed, setBorrowed] = useState([]);
  const [borrowerName, setBorrowerName] = useState('');
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalBorrowed, setTotalBorrowed] = useState(0);
  const [selectedCD, setSelectedCD] = useState(null);
  const [borrowModalVisible, setBorrowModalVisible] = useState(false);
  const [returnModalVisible, setReturnModalVisible] = useState(false);
  const [selectedBorrow, setSelectedBorrow] = useState(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadData();
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);

  useEffect(() => { saveData(); }, [cds, borrowed, totalIncome, totalBorrowed]);

  
  const initializeInventory = () => {
    const initialCDs = [
      { id: '1', title: 'Thriller',          artist: 'Michael Jackson', copies: 3 },
      { id: '2', title: 'Back in Black',     artist: 'AC/DC',           copies: 2 },
      { id: '3', title: '21',                artist: 'Adele',           copies: 4 },
      { id: '4', title: 'Abbey Road',        artist: 'The Beatles',     copies: 2 },
      { id: '5', title: 'Rumours',           artist: 'Fleetwood Mac',   copies: 1 },
    ];
    setCds(initialCDs);
  };

  const loadData = async () => {
    try {
      const [cdsData, borrowedData, incomeData, tbData] = await Promise.all([
        AsyncStorage.getItem('cds'),
        AsyncStorage.getItem('borrowed'),
        AsyncStorage.getItem('income'),
        AsyncStorage.getItem('totalBorrowed'),
      ]);
      if (cdsData)     setCds(JSON.parse(cdsData));       else initializeInventory();
      if (borrowedData) setBorrowed(JSON.parse(borrowedData));
      if (incomeData)   setTotalIncome(JSON.parse(incomeData));
      if (tbData)       setTotalBorrowed(JSON.parse(tbData));
    } catch (e) { console.error(e); }
  };

  const saveData = async () => {
    try {
      await Promise.all([
        AsyncStorage.setItem('cds',           JSON.stringify(cds)),
        AsyncStorage.setItem('borrowed',      JSON.stringify(borrowed)),
        AsyncStorage.setItem('income',        JSON.stringify(totalIncome)),
        AsyncStorage.setItem('totalBorrowed', JSON.stringify(totalBorrowed)),
      ]);
    } catch (e) { console.error(e); }
  };

  
  const openBorrowModal = (cd) => {
    if (cd.copies <= 0) {
      Alert.alert('❌ Not Available', `"${cd.title}" has no copies left.`);
      return;
    }
    setSelectedCD(cd);
    setBorrowerName('');
    setBorrowModalVisible(true);
  };

  const confirmBorrow = () => {
    if (!borrowerName.trim()) {
      Alert.alert('Missing Info', 'Please enter the borrower\'s name.');
      return;
    }
    const borrowDate = new Date();
    const dueDate = new Date();
    dueDate.setDate(borrowDate.getDate() + 7);

    const newBorrow = {
      id:         Date.now().toString(),
      cdId:       selectedCD.id,
      title:      selectedCD.title,
      artist:     selectedCD.artist,
      borrower:   borrowerName.trim(),
      borrowDate: borrowDate.toISOString(),
      dueDate:    dueDate.toISOString(),
    };

    setCds(prev => prev.map(c => c.id === selectedCD.id ? { ...c, copies: c.copies - 1 } : c));
    setBorrowed(prev => [...prev, newBorrow]);
    setTotalBorrowed(prev => prev + 1);
    setBorrowModalVisible(false);
    setBorrowerName('');
    setSelectedCD(null);
  };

  const openReturnModal = (item) => {
    setSelectedBorrow(item);
    setReturnModalVisible(true);
  };

  const confirmReturn = () => {
    const penalty = calcPenalty(selectedBorrow.dueDate);
    setBorrowed(prev => prev.filter(b => b.id !== selectedBorrow.id));
    setCds(prev => prev.map(c => c.id === selectedBorrow.cdId ? { ...c, copies: c.copies + 1 } : c));
    setTotalIncome(prev => prev + penalty);
    setReturnModalVisible(false);

    setTimeout(() => {
      Alert.alert(
        penalty > 0 ? '⚠️ Returned with Penalty' : '✅ Returned Successfully',
        penalty > 0
          ? `Late by ${Math.floor((new Date() - new Date(selectedBorrow.dueDate)) / 86400000)} day(s).\nPenalty: PHP ${penalty}.00`
          : 'Returned on time. No penalty.',
      );
      setSelectedBorrow(null);
    }, 300);
  };


  const renderCD = ({ item }) => {
    const available = item.copies > 0;
    return (
      <View style={[styles.cdCard, !available && styles.cdCardUnavailable]}>
        <View style={styles.cdCardLeft}>
          <View style={styles.cdDisc}>
            <Text style={styles.cdDiscText}>💿</Text>
          </View>
          <View style={styles.cdInfo}>
            <Text style={styles.cdTitle}>{item.title}</Text>
            <Text style={styles.cdArtist}>{item.artist}</Text>
          </View>
        </View>
        <View style={styles.cdCardRight}>
          <Badge
            text={available ? `${item.copies} left` : 'None'}
            color={available ? C.green : C.textMuted}
            bg={available ? C.greenSoft : C.cardBor}
          />
          <TouchableOpacity
            style={[styles.borrowBtn, !available && styles.borrowBtnDisabled]}
            onPress={() => openBorrowModal(item)}
            activeOpacity={0.7}
          >
            <Text style={[styles.borrowBtnText, !available && styles.borrowBtnTextDisabled]}>
              {available ? 'Borrow' : 'N/A'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderBorrowed = ({ item }) => {
    const penalty = calcPenalty(item.dueDate);
    const overdue = isOverdue(item.dueDate);
    return (
      <View style={[styles.borrowCard, overdue && styles.borrowCardOverdue]}>
        {overdue && (
          <View style={styles.overdueStripe}>
            <Text style={styles.overdueStripeText}>OVERDUE</Text>
          </View>
        )}
        <View style={styles.borrowCardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.borrowTitle}>{item.title}</Text>
            <Text style={styles.borrowArtist}>{item.artist}</Text>
          </View>
          {overdue && (
            <Badge text={`PHP ${penalty}`} color={C.red} bg={C.redSoft} />
          )}
        </View>
        <View style={styles.borrowMeta}>
          <View style={styles.metaRow}>
            <Text style={styles.metaIcon}>👤</Text>
            <Text style={styles.metaText}>{item.borrower}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaIcon}>📅</Text>
            <Text style={styles.metaText}>Borrowed: {fmt(item.borrowDate)}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaIcon}>{overdue ? '🔴' : '🟢'}</Text>
            <Text style={[styles.metaText, overdue && { color: C.red }]}>
              Due: {fmt(item.dueDate)}{overdue ? ' (Overdue)' : ''}
            </Text>
          </View>
          {!overdue && (
            <View style={styles.metaRow}>
              <Text style={styles.metaIcon}>✅</Text>
              <Text style={[styles.metaText, { color: C.green }]}>No penalty</Text>
            </View>
          )}
        </View>
        <TouchableOpacity style={styles.returnBtn} onPress={() => openReturnModal(item)} activeOpacity={0.7}>
          <Text style={styles.returnBtnText}>↩ Return CD</Text>
        </TouchableOpacity>
      </View>
    );
  };


  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSub}>INVENTORY MANAGER</Text>
          <Text style={styles.headerTitle}>CD Borrowing</Text>
        </View>
        <Text style={styles.headerLogo}>💿</Text>
      </View>

      <Animated.ScrollView
        style={{ opacity: fadeAnim }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        {/* Stats */}
        <View style={styles.statsRow}>
          <StatCard label="All-Time Borrowed" value={totalBorrowed}       color={C.blue}   icon="📦" />
          <StatCard label="Total Income"       value={`₱${totalIncome}`}  color={C.accent} icon="💰" />
          <StatCard label="Currently Out"      value={borrowed.length}    color={C.yellow} icon="🔄" />
        </View>

        {/* Available CDs */}
        <SectionHeader title="Available CDs" count={cds.length} />
        <FlatList
          data={cds}
          keyExtractor={item => item.id}
          renderItem={renderCD}
          scrollEnabled={false}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          ListEmptyComponent={<Text style={styles.emptyText}>No CDs in inventory.</Text>}
        />

        {/* Borrowed CDs */}
        <SectionHeader title="Borrowed CDs" count={borrowed.length} />
        <FlatList
          data={borrowed}
          keyExtractor={item => item.id}
          renderItem={renderBorrowed}
          scrollEnabled={false}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyCardIcon}>📭</Text>
              <Text style={styles.emptyCardText}>No CDs currently borrowed.</Text>
            </View>
          }
        />

        <View style={{ height: 40 }} />
      </Animated.ScrollView>

      {/* ── Borrow Modal ──────────────────────────────────────────────────────── */}
      <Modal
        visible={borrowModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setBorrowModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Borrow CD</Text>
            {selectedCD && (
              <View style={styles.modalCDPreview}>
                <Text style={styles.modalCDTitle}>{selectedCD.title}</Text>
                <Text style={styles.modalCDArtist}>{selectedCD.artist}</Text>
                <Badge text={`${selectedCD.copies} copies available`} color={C.green} bg={C.greenSoft} />
              </View>
            )}
            <View style={styles.modalDates}>
              <View style={styles.modalDateBox}>
                <Text style={styles.modalDateLabel}>Borrow Date</Text>
                <Text style={styles.modalDateValue}>{fmt(new Date())}</Text>
              </View>
              <View style={styles.modalDateDivider} />
              <View style={styles.modalDateBox}>
                <Text style={styles.modalDateLabel}>Due Date</Text>
                <Text style={[styles.modalDateValue, { color: C.accent }]}>
                  {fmt(new Date(Date.now() + 7 * 86400000))}
                </Text>
              </View>
            </View>
            <Text style={styles.inputLabel}>Borrower's Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Juan dela Cruz"
              placeholderTextColor={C.textMuted}
              value={borrowerName}
              onChangeText={setBorrowerName}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setBorrowModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={confirmBorrow}>
                <Text style={styles.confirmBtnText}>Confirm Borrow</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Return Modal ──────────────────────────────────────────────────────── */}
      <Modal
        visible={returnModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setReturnModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Return CD</Text>
            {selectedBorrow && (() => {
              const penalty = calcPenalty(selectedBorrow.dueDate);
              const overdue = penalty > 0;
              return (
                <>
                  <View style={styles.modalCDPreview}>
                    <Text style={styles.modalCDTitle}>{selectedBorrow.title}</Text>
                    <Text style={styles.modalCDArtist}>{selectedBorrow.artist}</Text>
                  </View>
                  <View style={[styles.penaltyBox, overdue ? styles.penaltyBoxOverdue : styles.penaltyBoxOk]}>
                    <Text style={styles.penaltyBoxIcon}>{overdue ? '⚠️' : '✅'}</Text>
                    <View>
                      <Text style={[styles.penaltyBoxTitle, { color: overdue ? C.red : C.green }]}>
                        {overdue ? 'Overdue Return' : 'On-time Return'}
                      </Text>
                      <Text style={styles.penaltyBoxSub}>
                        {overdue
                          ? `Penalty: PHP ${penalty}.00 (PHP 2/day)`
                          : 'No penalty — returned on or before due date.'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.modalDates}>
                    <View style={styles.modalDateBox}>
                      <Text style={styles.modalDateLabel}>Borrower</Text>
                      <Text style={styles.modalDateValue}>{selectedBorrow.borrower}</Text>
                    </View>
                    <View style={styles.modalDateDivider} />
                    <View style={styles.modalDateBox}>
                      <Text style={styles.modalDateLabel}>Due Date</Text>
                      <Text style={[styles.modalDateValue, overdue && { color: C.red }]}>
                        {fmt(selectedBorrow.dueDate)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.modalActions}>
                    <TouchableOpacity style={styles.cancelBtn} onPress={() => setReturnModalVisible(false)}>
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.confirmBtn, overdue && { backgroundColor: C.red }]}
                      onPress={confirmReturn}
                    >
                      <Text style={styles.confirmBtnText}>
                        {overdue ? `Pay & Return` : 'Confirm Return'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>
    </View>
  );
}


const styles = StyleSheet.create({
  root:              { flex: 1, backgroundColor: C.bg },
  scrollContent:     { paddingHorizontal: 16, paddingBottom: 20 },

  
  header:            { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                       paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 48 : 56, paddingBottom: 16,
                       backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.cardBor,
                       shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 6 },
                       shadowRadius: 12, elevation: 4 },
  headerSub:         { fontSize: 10, letterSpacing: 3, color: C.textMuted, marginBottom: 2 },
  headerTitle:       { fontSize: 26, fontWeight: '800', color: C.textPri, letterSpacing: -0.5 },
  headerLogo:        { fontSize: 36 },


  statsRow:          { flexDirection: 'row', gap: 8, marginTop: 16, marginBottom: 4 },
  statCard:          { flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 14,
                       borderWidth: 1, borderColor: C.cardBor, alignItems: 'center',
                       shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 6 },
                       shadowRadius: 12, elevation: 3 },
  statIcon:          { fontSize: 18, marginBottom: 6 },
  statValue:         { fontSize: 18, fontWeight: '800', letterSpacing: -0.5 },
  statLabel:         { fontSize: 10, color: C.textMuted, marginTop: 3, textAlign: 'center',
                       letterSpacing: 0.6, textTransform: 'uppercase' },

  
  sectionHeader:     { flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 10, gap: 10 },
  sectionTitle:      { fontSize: 15, fontWeight: '700', color: C.textPri, letterSpacing: 0.3 },
  sectionCount:      { backgroundColor: C.cardBor, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2 },
  sectionCountText:  { fontSize: 12, color: C.textSec, fontWeight: '600' },


  cdCard:            { backgroundColor: C.card, borderRadius: 16, padding: 14, flexDirection: 'row',
                       justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: C.cardBor,
                       shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 6 },
                       shadowRadius: 14, elevation: 2 },
  cdCardUnavailable: { opacity: 0.55 },
  cdCardLeft:        { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  cdDisc:            { width: 42, height: 42, borderRadius: 21, backgroundColor: C.cardBor,
                       justifyContent: 'center', alignItems: 'center' },
  cdDiscText:        { fontSize: 22 },
  cdInfo:            { flex: 1 },
  cdTitle:           { fontSize: 14, fontWeight: '700', color: C.textPri, marginBottom: 2 },
  cdArtist:          { fontSize: 12, color: C.textSec },
  cdCardRight:       { alignItems: 'flex-end', gap: 8 },
  borrowBtn:         { backgroundColor: C.accent, paddingHorizontal: 16, paddingVertical: 7,
                       borderRadius: 20 },
  borrowBtnDisabled: { backgroundColor: C.cardBor },
  borrowBtnText:     { color: C.white, fontSize: 12, fontWeight: '700' },
  borrowBtnTextDisabled: { color: C.textMuted },


  badge:             { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  badgeText:         { fontSize: 11, fontWeight: '700' },


  borrowCard:        { backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: 1,
                       borderColor: C.cardBor, overflow: 'hidden',
                       shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 6 },
                       shadowRadius: 14, elevation: 2 },
  borrowCardOverdue: { borderColor: C.red + '60', backgroundColor: C.redSoft },
  overdueStripe:     { position: 'absolute', top: 10, right: -20, backgroundColor: C.red,
                       paddingHorizontal: 24, paddingVertical: 3, transform: [{ rotate: '15deg' }] },
  overdueStripeText: { color: C.white, fontSize: 8, fontWeight: '900', letterSpacing: 2 },
  borrowCardHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  borrowTitle:       { fontSize: 15, fontWeight: '700', color: C.textPri },
  borrowArtist:      { fontSize: 12, color: C.textSec, marginTop: 1 },
  borrowMeta:        { gap: 5, marginBottom: 12 },
  metaRow:           { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaIcon:          { fontSize: 12, width: 16 },
  metaText:          { fontSize: 12, color: C.textSec },
  returnBtn:         { backgroundColor: C.cardBor, borderRadius: 10, paddingVertical: 9,
                       alignItems: 'center', borderWidth: 1, borderColor: C.blue + '40' },
  returnBtnText:     { color: C.blue, fontSize: 13, fontWeight: '700' },


  emptyText:         { color: C.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 12 },
  emptyCard:         { backgroundColor: C.card, borderRadius: 16, padding: 24, alignItems: 'center',
                       borderWidth: 1, borderColor: C.cardBor, borderStyle: 'dashed',
                       shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 6 },
                       shadowRadius: 10, elevation: 1 },
  emptyCardIcon:     { fontSize: 36, marginBottom: 8 },
  emptyCardText:     { color: C.textMuted, fontSize: 13 },


  modalOverlay:      { flex: 1, backgroundColor: '#00000090', justifyContent: 'flex-end' },
  modalSheet:        { backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
                       padding: 20, paddingBottom: 36, borderTopWidth: 1, borderColor: C.cardBor,
                       shadowColor: '#000', shadowOpacity: 0.12, shadowOffset: { width: 0, height: -12 },
                       shadowRadius: 20, elevation: 6 },
  modalHandle:       { width: 40, height: 4, backgroundColor: C.cardBor, borderRadius: 2,
                       alignSelf: 'center', marginBottom: 16 },
  modalTitle:        { fontSize: 20, fontWeight: '800', color: C.textPri, marginBottom: 16 },
  modalCDPreview:    { backgroundColor: C.card, borderRadius: 12, padding: 14, marginBottom: 14,
                       borderWidth: 1, borderColor: C.cardBor, gap: 4 },
  modalCDTitle:      { fontSize: 16, fontWeight: '700', color: C.textPri },
  modalCDArtist:     { fontSize: 13, color: C.textSec },
  modalDates:        { flexDirection: 'row', backgroundColor: C.card, borderRadius: 12,
                       marginBottom: 16, borderWidth: 1, borderColor: C.cardBor, overflow: 'hidden' },
  modalDateBox:      { flex: 1, padding: 14, alignItems: 'center' },
  modalDateDivider:  { width: 1, backgroundColor: C.cardBor },
  modalDateLabel:    { fontSize: 10, color: C.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 },
  modalDateValue:    { fontSize: 14, fontWeight: '700', color: C.textPri },

  inputLabel:        { fontSize: 12, color: C.textSec, marginBottom: 6, letterSpacing: 0.5 },
  input:             { backgroundColor: C.card, borderRadius: 12, padding: 14, color: C.textPri,
                       fontSize: 15, borderWidth: 1, borderColor: C.cardBor, marginBottom: 16 },

  modalActions:      { flexDirection: 'row', gap: 10 },
  cancelBtn:         { flex: 1, backgroundColor: C.card, borderRadius: 12, paddingVertical: 14,
                       alignItems: 'center', borderWidth: 1, borderColor: C.cardBor },
  cancelBtnText:     { color: C.textSec, fontSize: 14, fontWeight: '600' },
  confirmBtn:        { flex: 2, backgroundColor: C.accent, borderRadius: 12, paddingVertical: 14,
                       alignItems: 'center' },
  confirmBtnText:    { color: C.white, fontSize: 14, fontWeight: '800' },

  penaltyBox:        { flexDirection: 'row', borderRadius: 12, padding: 14, marginBottom: 14,
                       gap: 12, alignItems: 'center', borderWidth: 1 },
  penaltyBoxOverdue: { backgroundColor: C.redSoft, borderColor: C.red + '50' },
  penaltyBoxOk:      { backgroundColor: C.greenSoft, borderColor: C.green + '50' },
  penaltyBoxIcon:    { fontSize: 24 },
  penaltyBoxTitle:   { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  penaltyBoxSub:     { fontSize: 12, color: C.textSec },
});