import React from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

/** Desktop browser: top navigation and multi-column screens. Phones and narrow windows keep the app layout. */
export const WIDE_MIN = 960;

export function useLayout(): { wide: boolean; cols: number } {
  const { width } = useWindowDimensions();
  const wide = Platform.OS === 'web' && width >= WIDE_MIN;
  return { wide, cols: !wide ? 1 : width >= 1380 ? 3 : 2 };
}

type Spanning = { span?: 'full'; weight?: number };

/**
 * Screen container. On a phone it is the usual scrolling column. In a wide browser window the cards are laid out
 * in columns across the page; a child with `span="full"` (header, session bar, filters) takes the whole row and
 * starts a new block of columns below it. A block never has more columns than cards.
 * flow="rows" (default): cards are dealt left to right, so reading order stays row by row (week days, settings).
 * flow="columns": a chronological list fills the first column top to bottom, then the next; `weight` on a card
 * (e.g. its number of lines) balances the column heights.
 */
export function Page({ children, flow = 'rows' }: { children: React.ReactNode; flow?: 'rows' | 'columns' }) {
  const { wide, cols } = useLayout();
  if (!wide) return <ScrollView contentContainerStyle={st.narrow}>{children}</ScrollView>;

  const blocks: React.ReactNode[] = [];
  let run: React.ReactElement[] = [];
  const flush = () => {
    if (!run.length) return;
    const n = Math.min(cols, run.length);
    const columns: React.ReactElement[][] = Array.from({ length: n }, () => []);
    if (flow === 'rows') run.forEach((c, i) => columns[i % n].push(c));
    else {
      const w = run.map((c) => Math.max(1, (c.props as Spanning).weight ?? 1));
      const total = w.reduce((a, b) => a + b, 0);
      let col = 0;
      let acc = 0;
      run.forEach((c, i) => {
        if (col < n - 1 && columns[col].length > 0 && acc + w[i] / 2 > (total * (col + 1)) / n) col++;
        columns[col].push(c);
        acc += w[i];
      });
    }
    blocks.push(
      <View key={`b${blocks.length}`} style={st.row}>
        {columns.map((col, i) => (
          <View key={i} style={st.col}>
            {col}
          </View>
        ))}
      </View>,
    );
    run = [];
  };
  React.Children.toArray(children).forEach((c) => {
    if (!React.isValidElement(c)) return;
    if ((c.props as Spanning).span === 'full') {
      flush();
      blocks.push(c);
    } else run.push(c);
  });
  flush();

  return (
    <ScrollView contentContainerStyle={st.wideOuter}>
      <View style={st.wideInner}>{blocks}</View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  narrow: { padding: 16, paddingBottom: 40 },
  wideOuter: { paddingHorizontal: 28, paddingTop: 24, paddingBottom: 48, alignItems: 'center' },
  wideInner: { width: '100%', maxWidth: 1440 },
  row: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  col: { flex: 1, minWidth: 0 },
});
