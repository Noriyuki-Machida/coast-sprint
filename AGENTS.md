# COAST SPRINT v1.0.0

- GitHub Pages 用の軽量レースゲーム。ルートの index.html から起動。ビルド不要。
- index.html と style.css が画面、main.js が入力・音・保存・状態遷移、tracks.js が4コース、race.js が120Hzの走行計算、draw.js がCanvas描画。assets に WebP と SVG を収録。
- 旧作の原本やセーブデータは変更しない。coast-sprint.1. の既存保存キーと画像のコマ配置を維持する。個人情報・秘密情報・作業用データは公開しない。
- 確認は node test.cjs と node --check main.js と node --check draw.js。ブラウザでPC横画面・スマホ縦画面の操作、ゴール、記録、一時停止も確認。
- 実車や実在のコースを正確に再現するシミュレーターではない。音声の再生と記録の永続化はブラウザ設定に依存する。
