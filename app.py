import os
import re
import html
import time
import logging
import threading
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

import requests
from flask import Flask, jsonify, render_template, request

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
logger = logging.getLogger(__name__)

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_TTL = 300  # seconds

feed_cache = {
    'data': None,
    'timestamp': 0
}
cache_lock = threading.Lock()


class _HTMLStripper(HTMLParser):
    """Collects text nodes, discarding all tags."""
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)

    def get_text(self):
        return re.sub(r'\s+', ' ', ''.join(self.parts)).strip()


def clean_html_to_text(html_content):
    stripper = _HTMLStripper()
    stripper.feed(html_content)
    return html.unescape(stripper.get_text())


def split_entry_content(content_html):
    """
    Splits entry HTML into sub-updates on <h3> boundaries.
    Returns list of dicts: [{'type': str, 'html': str, 'text': str}]
    """
    if not content_html:
        return []

    parts = re.split(r'(<h3>.*?</h3>)', content_html)
    sub_updates = []

    if parts[0].strip():
        raw = parts[0].strip()
        sub_updates.append({'type': 'Update', 'html': raw, 'text': clean_html_to_text(raw)})

    for i in range(1, len(parts), 2):
        h_type = clean_html_to_text(parts[i])
        raw = parts[i + 1].strip() if i + 1 < len(parts) else ""
        sub_updates.append({'type': h_type, 'html': raw, 'text': clean_html_to_text(raw)})

    return sub_updates


def fetch_and_parse_feed():
    headers = {
        'User-Agent': (
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
            'AppleWebKit/537.36 (KHTML, like Gecko) '
            'Chrome/91.0.4472.124 Safari/537.36'
        )
    }

    response = requests.get(FEED_URL, headers=headers, timeout=15)
    response.raise_for_status()

    root = ET.fromstring(response.content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    fallback_link = 'https://docs.cloud.google.com/bigquery/docs/release-notes'

    entries = []
    for entry in root.findall('atom:entry', ns):
        title = entry.find('atom:title', ns)
        updated = entry.find('atom:updated', ns)
        link = entry.find("atom:link[@rel='alternate']", ns) or entry.find('atom:link', ns)
        content_elem = entry.find('atom:content', ns)

        content_html = content_elem.text if content_elem is not None else ''

        entries.append({
            'date': title.text if title is not None else 'Unknown Date',
            'updated': updated.text if updated is not None else '',
            'link': link.attrib.get('href', fallback_link) if link is not None else fallback_link,
            'sub_updates': split_entry_content(content_html),
        })

    logger.info("Fetched %d entries from feed", len(entries))
    return entries


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/api/release-notes')
def release_notes_api():
    force_refresh = request.args.get('force', 'false').lower() == 'true'
    now = time.time()

    with cache_lock:
        if not force_refresh and feed_cache['data'] and (now - feed_cache['timestamp'] < CACHE_TTL):
            return jsonify({'source': 'cache', 'entries': feed_cache['data']})

    try:
        entries = fetch_and_parse_feed()
        with cache_lock:
            feed_cache['data'] = entries
            feed_cache['timestamp'] = time.time()
        return jsonify({'source': 'network', 'entries': entries})
    except Exception as e:
        logger.error("Failed to fetch feed: %s", e)
        with cache_lock:
            if feed_cache['data']:
                return jsonify({'source': 'stale_cache', 'entries': feed_cache['data'], 'error': str(e)})
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    host = os.environ.get('FLASK_HOST', '127.0.0.1')
    port = int(os.environ.get('FLASK_PORT', 5000))
    debug = os.environ.get('FLASK_DEBUG', 'false').lower() == 'true'
    app.run(host=host, port=port, debug=debug)
