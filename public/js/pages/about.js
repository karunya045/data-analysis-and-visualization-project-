/* About the Project: purpose, users, data, method, tools and limits. */
import { h, api, fmt, simpleCard } from '../util.js';
import { pageHead } from '../shared.js';

const list = (items) => h('ul', { style: { margin: 0, paddingLeft: '20px', display: 'grid', gap: '6px' } }, items.map((i) => h('li', {}, i)));

export default async function about(root, { meta }) {
  const [q, s, pl] = await Promise.all([api('/api/quality', { filters: false }), api('/api/summary', { filters: false, params: { year: 'all', region: 'all' } }), api('/api/places', { filters: false })]);
  const rows = q.checks[0].detail.match(/\d+ rows/)?.[0] || '288 rows';

  root.append(pageHead('About the Project', 'Telangana Tourism Data Analysis and Interactive Dashboard · B.Tech Data Analysis and Visualization'));

  root.append(h('div', { class: 'grid' },
    simpleCard({
      className: 'span-8', title: 'Problem and objective',
      body: h('div', { class: 'prose' },
        h('p', {}, 'Telangana has a wide range of historical, cultural, religious and natural tourist destinations. Visitor data is hard to read when it is spread across several files and sources, which makes it difficult for tourism departments, businesses, travellers and researchers to see trends, compare domestic and foreign tourism or understand which destinations matter most.'),
        h('p', {}, 'This project analyses Telangana’s tourism data and presents it as an interactive dashboard. It compares domestic and foreign visits, ranks districts and destinations, shows monthly and yearly trends, and lets people explore tourist places on a Geoapify-powered map.')),
    }),
    simpleCard({
      className: 'span-4', title: 'At a glance',
      body: h('dl', { class: 'kv' },
        h('dt', {}, 'Period'), h('dd', {}, s.period),
        h('dt', {}, 'Districts'), h('dd', {}, String(s.districtCount)),
        h('dt', {}, 'Destinations'), h('dd', {}, String(pl.places.length)),
        h('dt', {}, 'Data rows'), h('dd', {}, rows),
        h('dt', {}, 'Total visits'), h('dd', {}, fmt.int(s.totals.total)),
        h('dt', {}, 'Charts'), h('dd', {}, 'D3 v7'),
        h('dt', {}, 'Map'), h('dd', {}, 'Geoapify'))
    })));

  root.append(h('div', { class: 'grid' },
    simpleCard({
      className: 'span-6', title: 'Who it is for',
      body: list([
        h('span', {}, h('b', {}, 'Tourism department and authorities. '), 'Monitor performance and plan.'),
        h('span', {}, h('b', {}, 'Tourism businesses. '), 'Hotels, operators and local services can see demand by month and district.'),
        h('span', {}, h('b', {}, 'Travellers. '), 'Discover places, read their history and get directions.'),
        h('span', {}, h('b', {}, 'Researchers and students. '), 'Study visitor patterns and download the data.'),
        h('span', {}, h('b', {}, 'Local communities. '), 'Understand tourism activity around them.')])
    }),
    simpleCard({
      className: 'span-6', title: 'What the dashboard answers',
      body: list([
        'How many tourists visit, and how do domestic and foreign visits compare?',
        'Which districts and destinations are most popular?',
        'When is the busy season, and how did 2025 compare with 2024?',
        'Where is revenue highest, and how full are hotels?',
        'Where are the places, what is their history, and how do I get there?'])
    })));

  root.append(h('div', { class: 'grid' }, simpleCard({
    className: 'span-12', title: 'How it was built',
    body: h('ol', { class: 'steps' },
      h('li', {}, h('div', {}, h('b', {}, 'Collect and clean the data'), h('span', {}, 'Cleaned tourism files for 2024 and 2025 (district by month, monthly trends and place comparisons) are kept in backend/data/raw.'))),
      h('li', {}, h('div', {}, h('b', {}, 'Check and combine'), h('span', {}, 'scripts/build-data.js validates every row (domestic plus foreign equals total, no duplicates, month names match numbers), cross-checks the files against each other and writes the JSON the server uses.'))),
      h('li', {}, h('div', {}, h('b', {}, 'Compute every figure on the server'), h('span', {}, 'backend/analytics.js calculates totals, growth, shares, seasonality, correlation and the written findings from the district-by-month records. The browser only draws what the API returns.'))),
      h('li', {}, h('div', {}, h('b', {}, 'Visualise'), h('span', {}, 'Each page uses D3 charts with tooltips and a table view, and a small map engine that loads Geoapify tiles and draws markers, bubbles and routes.'))),
      h('li', {}, h('div', {}, h('b', {}, 'Verify'), h('span', {}, 'npm test re-checks the data and every API function for each year and region filter.'))))
  })));

  root.append(h('div', { class: 'grid' },
    simpleCard({
      className: 'span-6', title: 'Data and quality',
      body: h('div', { class: 'checks' }, q.checks.map((c) =>
        h('div', { class: `check ${c.status}` }, h('span', { class: 'dot', 'aria-hidden': 'true' }, c.status === 'pass' ? '✓' : '!'), h('div', {}, h('b', {}, c.title), h('span', {}, c.detail)))))
    }),
    simpleCard({
      className: 'span-6', title: 'Things to know',
      body: list([
        'Visit figures are recorded per district, not per site. A place’s page shows its district’s visits.',
        'Revenue is an estimate in lakhs of rupees (1 crore = 100 lakhs), as given in the dataset.',
        'Place positions are approximate. Landmarks are within about 1 km; others within a few km.',
        'Foreign visitors are under 0.5% of visits, so their percentage changes swing widely.',
        'Correlations, such as visits against hotel occupancy, show association and not cause.',
        'All 43 destinations have photographs. Photo credits list the photographers, original files and licences.'])
    })));

  root.append(h('div', { class: 'grid' },
    simpleCard({
      className: 'span-6', title: 'Technology',
      body: h('dl', { class: 'kv' },
        h('dt', {}, 'Server'), h('dd', {}, 'Node.js (no packages to install)'),
        h('dt', {}, 'Interface'), h('dd', {}, 'HTML, CSS and JavaScript modules'),
        h('dt', {}, 'Charts'), h('dd', {}, 'D3 v7, bundled locally'),
        h('dt', {}, 'Maps'), h('dd', {}, 'Geoapify map tiles and routing'),
        h('dt', {}, 'Map data'), h('dd', {}, '© OpenStreetMap contributors'),
        h('dt', {}, 'Photos'), h('dd', {}, h('a', { href: 'https://github.com/karunya045/data-analysis-and-visualization-project-/blob/master/public/images/places/CREDITS.md' }, 'Photo credits and licences')),
        h('dt', {}, 'Fonts'), h('dd', {}, 'Poppins and Inter'))
    }),
    simpleCard({
      className: 'span-6', title: 'Explore further',
      body: h('div', { class: 'pp-actions' },
        h('a', { class: 'btn btn-solid', href: '#/analytics' }, 'Tourism Analytics'),
        h('a', { class: 'btn btn-line', href: '#/map' }, 'Interactive map'),
        h('a', { class: 'btn btn-line', href: '#/reports' }, 'Reports and downloads'),
        h('a', { class: 'btn btn-line', href: '/api/summary', target: '_blank', rel: 'noopener' }, 'Open the API'))
    })));
}
