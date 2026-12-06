import test from 'node:test';
import assert from 'node:assert/strict';
import { youtubeVideoId } from '../public/youtube.js';

test('accepts standard and alternate YouTube video URLs', () => {
  const videoId = 'AbCdEfGhI01';
  for (const url of [
    `https://youtu.be/${videoId}?si=share`,
    `https://www.youtube.com/watch?v=${videoId}&list=playlist`,
    `https://m.youtube.com/shorts/${videoId}`,
    `https://music.youtube.com/watch?v=${videoId}`,
    `https://youtube.com/embed/${videoId}`,
    `https://www.youtube.com/live/${videoId}`
  ]) {
    assert.equal(youtubeVideoId(url), videoId);
  }
});

test('rejects malformed or non-YouTube URLs', () => {
  assert.equal(youtubeVideoId('https://youtube.com.evil.example/watch?v=AbCdEfGhI01'), null);
  assert.equal(youtubeVideoId('javascript:https://youtu.be/AbCdEfGhI01'), null);
  assert.equal(youtubeVideoId('https://youtube.com/watch?v=bad-id'), null);
  assert.equal(youtubeVideoId('not a URL'), null);
});
