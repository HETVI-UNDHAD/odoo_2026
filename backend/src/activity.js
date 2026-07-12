import { supabase } from './supabaseClient.js';

export async function logActivity({ actorId, action, entityType, entityId, metadata = {} }) {
  const { error } = await supabase.from('activity_logs').insert({
    actor_employee_id: actorId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata
  });
  if (error) console.error('logActivity error:', error.message);
}

export async function notify({ employeeId, type, message, relatedEntityType, relatedEntityId }) {
  const { error } = await supabase.from('notifications').insert({
    employee_id: employeeId,
    type,
    message,
    related_entity_type: relatedEntityType,
    related_entity_id: relatedEntityId
  });
  if (error) console.error('notify error:', error.message);
}
