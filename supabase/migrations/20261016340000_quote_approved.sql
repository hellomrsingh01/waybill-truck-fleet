-- The pipeline funnel has a stage between sent and accepted. A quote can be
-- approved internally before the customer accepts it.
alter type quote_status add value if not exists 'approved' after 'sent';
