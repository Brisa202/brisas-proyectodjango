// src/utils/EventBus.js
// Sistema simple de eventos para comunicación entre componentes

class EventBus {
  constructor() {
    this.events = {};
  }

  // Suscribirse a un evento
  on(eventName, callback) {
    if (!this.events[eventName]) {
      this.events[eventName] = [];
    }
    this.events[eventName].push(callback);
    
    // Retornar función para desuscribirse fácilmente
    return () => this.off(eventName, callback);
  }

  // Desuscribirse de un evento
  off(eventName, callback) {
    if (!this.events[eventName]) return;
    
    this.events[eventName] = this.events[eventName].filter(
      cb => cb !== callback
    );
  }

  // Emitir un evento
  emit(eventName, data) {
    if (!this.events[eventName]) return;
    
    this.events[eventName].forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error(`Error en listener de ${eventName}:`, error);
      }
    });
  }

  // Limpiar todos los eventos (útil para testing)
  clear() {
    this.events = {};
  }
}

// Exportar instancia única (singleton)
export default new EventBus();