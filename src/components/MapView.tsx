import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';
import type { POI } from '../domain/entities/POI';
import { buildMapHtml, DEFAULT_MAP_OPTIONS } from '../infrastructure/map/mapHtml';
import {
  buildSetUserPositionScript,
  buildUpdateMarkersScript,
  parseMapMessage,
} from '../infrastructure/map/mapMessages';
import type { Coordinates } from '../domain/entities/POI';

type Props = {
  pois: POI[];
  onSelect: (poi: POI) => void;
  userPosition?: Coordinates | null;
  /** Marker label; lets the screen hide names covered by the fog of war. */
  labelFor?: (poi: POI) => string;
};

// react-native-webview declares `class WebView<P = undefined>`, whose props become
// `WebViewProps & undefined` (= never) under strict mode. An explicit `object`
// type argument keeps the real props type without casting.
type MapWebView = WebView<object>;

const defaultLabel = (poi: POI): string => poi.name;

export default function MapView({
  pois,
  onSelect,
  userPosition = null,
  labelFor = defaultLabel,
}: Props) {
  const web = useRef<MapWebView | null>(null);
  const html = useMemo(() => buildMapHtml(DEFAULT_MAP_OPTIONS), []);
  const updateMarkers = useCallback(
    () =>
      web.current?.injectJavaScript(
        buildUpdateMarkersScript(
          pois.map((p) => ({
            id: p.id,
            name: labelFor(p),
            latitude: p.coordinates.latitude,
            longitude: p.coordinates.longitude,
          })),
        ),
      ),
    [pois, labelFor],
  );
  useEffect(() => {
    updateMarkers();
  }, [updateMarkers]);
  useEffect(() => {
    if (userPosition)
      web.current?.injectJavaScript(buildSetUserPositionScript(userPosition, false));
  }, [userPosition]);
  const onMessage = (event: WebViewMessageEvent) => {
    const message = parseMapMessage(event.nativeEvent.data);
    if (message?.type === 'MAP_READY') {
      updateMarkers();
      if (userPosition)
        web.current?.injectJavaScript(buildSetUserPositionScript(userPosition, false));
    }
    if (message?.type === 'POI_CLICK') {
      const poi = pois.find((item) => item.id === message.id);
      if (poi) onSelect(poi);
    }
  };
  return (
    <View style={styles.container}>
      <WebView<object>
        ref={web}
        source={{ html }}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
      />
    </View>
  );
}
const styles = StyleSheet.create({ container: { flex: 1, overflow: 'hidden', borderRadius: 22 } });
