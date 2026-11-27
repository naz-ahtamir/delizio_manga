-- Sample manga seed data for local development
INSERT INTO manga (slug, title, synopsis, status, cover_url)
VALUES (
    'kopi-dan-pedang',
    'Kopi & Pedang: Midnight Shift',
    'Di sebuah kedai kopi 24 jam di sudut Neo-Jakarta, seorang barista eks-pemburu monster harus melayani pelanggan dari dunia lain sambil menyeduh espresso sempurna.',
    'ongoing',
    '/sample-manga/cover.svg'
)
ON CONFLICT (slug) DO NOTHING;

WITH m AS (
    SELECT id FROM manga WHERE slug = 'kopi-dan-pedang'
),
ch AS (
    INSERT INTO chapters (manga_id, chapter_number, title, status)
    SELECT id, 1, 'Pelanggan Jam 2 Pagi', 'published' FROM m
    ON CONFLICT (manga_id, chapter_number) DO UPDATE SET status = 'published'
    RETURNING id
)
INSERT INTO pages (chapter_id, page_number, image_key, image_url, width, height)
SELECT id, 1, 'sample/ch1/001.svg', '/sample-manga/ch1-01.svg', 800, 1200 FROM ch
UNION ALL
SELECT id, 2, 'sample/ch1/002.svg', '/sample-manga/ch1-02.svg', 800, 1200 FROM ch
UNION ALL
SELECT id, 3, 'sample/ch1/003.svg', '/sample-manga/ch1-03.svg', 800, 1200 FROM ch
UNION ALL
SELECT id, 4, 'sample/ch1/004.svg', '/sample-manga/ch1-04.svg', 800, 1200 FROM ch
ON CONFLICT (chapter_id, page_number) DO NOTHING;
