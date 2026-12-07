CREATE TABLE IF NOT EXISTS aq_site_counts (
 day date NOT NULL, environment text NOT NULL CHECK(environment IN ('test','production')),
 event text NOT NULL CHECK(event IN ('page','availability','occupied','form')),
 page text NOT NULL, source text NOT NULL, stay_month text NOT NULL,
 hits bigint NOT NULL CHECK(hits>0),
 PRIMARY KEY(day,environment,event,page,source,stay_month)
);
