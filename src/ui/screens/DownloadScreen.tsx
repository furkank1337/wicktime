import React from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';
import { DOWNLOAD_SHORT, RELEASES_URL, SIGNER_SHA256 } from '../../config';
import { useT } from '../../i18n';
import { Button, Card, H, Sub } from '../components';
import { Page, useLayout } from '../layout';
import { Appear } from '../motion';
import { useTheme } from '../theme';

const QR = require('../../../assets/download-qr.png');

/** Web only: where to get the mobile app. The button and the QR code lead to the latest GitHub release. */
export function DownloadScreen() {
  const T = useT();
  const D = T.download;
  const th = useTheme();
  const { wide } = useLayout();
  const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: 13, color: th.text } as const;
  let i = 1;

  return (
    <Page>
      <Appear i={0} span="full" style={st.header}>
        <Text style={[st.title, { color: th.text }]}>{D.title}</Text>
        <Text style={[st.lead, { color: th.sub }]}>{D.lead}</Text>
      </Appear>

      <Card i={i++}>
        <H>{D.android}</H>
        <Sub>{D.androidSub}</Sub>
        <Button label={D.androidBtn} onPress={() => Linking.openURL(RELEASES_URL)} />
        <Sub style={{ marginTop: 10 }}>{D.shortLink(DOWNLOAD_SHORT)}</Sub>
      </Card>

      {wide && (
        <Card i={i++}>
          <H>{D.scan}</H>
          <Sub>{D.scanSub}</Sub>
          <View style={st.qrWrap}>
            <Image source={QR} style={st.qr} accessibilityLabel={`QR: https://${DOWNLOAD_SHORT}/`} />
          </View>
        </Card>
      )}

      <Card i={i++}>
        <H>{D.steps}</H>
        {[D.step1, D.step2, D.step3].map((s, n) => (
          <View key={n} style={st.step}>
            <View style={[st.num, { borderColor: th.accent }]}>
              <Text style={{ color: th.accent, fontWeight: '800', fontSize: 13 }}>{n + 1}</Text>
            </View>
            <Text style={{ color: th.text, fontSize: 15, flex: 1, lineHeight: 21 }}>{s}</Text>
          </View>
        ))}
      </Card>

      <Card i={i++}>
        <H>{D.verify}</H>
        <Sub>{D.verifySub}</Sub>
        <Text selectable style={[mono, st.code, { backgroundColor: th.cardHi, borderColor: th.border }]}>
          {SIGNER_SHA256}
        </Text>
        <Text selectable style={[mono, st.code, { backgroundColor: th.cardHi, borderColor: th.border, color: th.sub }]}>
          {'sha256sum wicktime-*.apk\napksigner verify --print-certs wicktime-*.apk'}
        </Text>
      </Card>

      <Card i={i++}>
        <H>{D.ios}</H>
        <Sub>{D.iosSub}</Sub>
      </Card>

      <Card i={i++}>
        <H>{D.web}</H>
        <Sub>{D.webSub}</Sub>
      </Card>
    </Page>
  );
}

const st = StyleSheet.create({
  header: { marginBottom: 18, marginTop: 4 },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  lead: { fontSize: 16, lineHeight: 23, marginTop: 6, maxWidth: 640 },
  qrWrap: { alignItems: 'flex-start', marginTop: 12 },
  qr: { width: 200, height: 200, borderRadius: 12 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 7 },
  num: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: -1 },
  code: { marginTop: 10, padding: 10, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, lineHeight: 19 },
});
