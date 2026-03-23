-- 1. Purge stale prefixed entries (spec:*, agent:*, deliverable:*)
--    These were stored with prefix in the URI column before the cache key unification fix.
--    If a raw-URI equivalent exists, the prefixed row is a duplicate.
DELETE FROM metadata_cache
WHERE uri LIKE 'spec:%' OR uri LIKE 'agent:%' OR uri LIKE 'deliverable:%';

-- 2. Clean expired entries
SELECT cleanup_metadata_cache();

-- 3. Schedule hourly cleanup via pg_cron (Supabase has pg_cron enabled by default)
--    If pg_cron is not available, this will fail gracefully — manual cleanup still works.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('cleanup_metadata_cache');
    PERFORM cron.schedule(
      'cleanup_metadata_cache',
      '0 * * * *',
      'SELECT cleanup_metadata_cache()'
    );
    RAISE NOTICE 'pg_cron: metadata_cache cleanup scheduled hourly';
  ELSE
    RAISE NOTICE 'pg_cron not available — schedule cleanup_metadata_cache() manually';
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron scheduling failed: % — schedule manually', SQLERRM;
END;
$$;
