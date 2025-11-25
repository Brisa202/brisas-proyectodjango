# accounts/views.py
from django.contrib.auth import get_user_model, authenticate, login
from django.contrib.auth.tokens import default_token_generator
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes, force_str
from django.core.mail import send_mail
from django.conf import settings
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status 
from .models import Perfil, FailedLoginAttempt
from .serializers import FailedLoginAttemptSerializer

User = get_user_model()

MAX_LOGIN_ATTEMPTS = 5

class LoginAPIView(APIView):
    """
    Maneja el inicio de sesión, el conteo de intentos fallidos y el bloqueo de cuenta.
    """
    permission_classes = [] 

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')

        user = authenticate(request, username=username, password=password)

        if user is not None:
            # ÉXITO: Reiniciar el contador y loguear
            if user.is_active:
                if hasattr(user, 'perfil'):
                    user.perfil.reset_failed_attempts()
                
                login(request, user) 

                groups = list(user.groups.values_list('name', flat=True))
                return Response({
                    'success': True,
                    'message': 'Login exitoso.',
                    'id': user.id,
                    'username': user.username,
                    'groups': groups,
                }, status=status.HTTP_200_OK)
            else:
                return Response({
                    'success': False, 
                    'message': 'Tu cuenta está bloqueada. Contacta a un administrador.'
                }, status=status.HTTP_401_UNAUTHORIZED)
        
        else:
            # FALLO: Contar intentos fallidos
            message = 'Credenciales inválidas. Intento de autenticación fallido.'
            
            try:
                user_to_check = User.objects.get(username=username)
                
                if user_to_check.is_active and hasattr(user_to_check, 'perfil'):
                    perfil = user_to_check.perfil
                    
                    perfil.failed_login_attempts += 1
                    perfil.save(update_fields=['failed_login_attempts'])
                    
                    attempts_left = MAX_LOGIN_ATTEMPTS - perfil.failed_login_attempts
                    
                    if perfil.failed_login_attempts >= MAX_LOGIN_ATTEMPTS:
                        user_to_check.is_active = False
                        user_to_check.save(update_fields=['is_active'])
                        message = "Demasiados intentos fallidos. Tu cuenta ha sido bloqueada. Contacta a un administrador."
                    elif attempts_left > 0 and attempts_left <= 2: 
                        message += f" Te quedan {attempts_left} intentos antes de que tu cuenta sea bloqueada."
                        
            except User.DoesNotExist:
                pass

            return Response({'success': False, 'message': message}, status=status.HTTP_401_UNAUTHORIZED)


class PerfilUsuarioAPIView(APIView):
    """
    Devuelve perfil básico + grupos + alertas de seguridad
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        u = request.user
        grupos = list(u.groups.values_list('name', flat=True))

        # 🔥 Obtener el rol del perfil
        rol = None
        if hasattr(u, 'perfil'):
            rol = u.perfil.rol

        # 🔍 Contar intentos no reconocidos
        unacknowledged_count = FailedLoginAttempt.objects.filter(
            user=u, acknowledged=False
        ).count()

        return Response({
            "id": u.id,
            "username": u.username,
            "email": u.email,
            "is_staff": u.is_staff,
            "is_superuser": u.is_superuser,
            "groups": grupos,
            "rol": rol,
            "unacknowledged_failed_attempts": unacknowledged_count,
        })


class FailedLoginAttemptsAPIView(APIView):
    """
    GET: Obtiene los intentos fallidos no reconocidos del usuario autenticado
    POST: Marca todos los intentos como reconocidos
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        """Obtiene los últimos intentos fallidos no reconocidos"""
        attempts = FailedLoginAttempt.objects.filter(
            user=request.user,
            acknowledged=False
        )[:10]
        
        serializer = FailedLoginAttemptSerializer(attempts, many=True)
        return Response({
            'count': attempts.count(),
            'attempts': serializer.data
        }, status=status.HTTP_200_OK)
    
    def post(self, request):
        """Marca todos los intentos fallidos como reconocidos"""
        updated = FailedLoginAttempt.objects.filter(
            user=request.user,
            acknowledged=False
        ).update(acknowledged=True)
        
        return Response({
            'success': True,
            'message': f'{updated} intento(s) marcado(s) como reconocido(s).'
        }, status=status.HTTP_200_OK)


class FailedLoginHistoryAPIView(APIView):
    """
    Obtiene todo el historial de intentos fallidos (últimos 30 días)
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        from datetime import timedelta
        from django.utils import timezone
        
        since = timezone.now() - timedelta(days=30)
        
        attempts = FailedLoginAttempt.objects.filter(
            user=request.user,
            timestamp__gte=since
        )[:50]
        
        serializer = FailedLoginAttemptSerializer(attempts, many=True)
        return Response({
            'total': attempts.count(),
            'attempts': serializer.data
        }, status=status.HTTP_200_OK)


class ForgotPasswordAPIView(APIView):
    """
    Recibe un email y envía un link de recuperación de contraseña
    """
    permission_classes = []

    def post(self, request):
        email = request.data.get('email')
        
        if not email:
            return Response({
                'success': False,
                'message': 'El email es requerido.'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            user = User.objects.get(email=email)
            
            # Generar token y uid
            token = default_token_generator.make_token(user)
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            
            # Construir el link de recuperación (ajusta el dominio según tu frontend)
            reset_link = f"{settings.FRONTEND_URL}/reset-password/{uid}/{token}/"
            
            # Enviar email
            send_mail(
                subject='Recuperación de contraseña',
                message=f'Hola {user.username},\n\nHaz clic en el siguiente enlace para restablecer tu contraseña:\n{reset_link}\n\nEste enlace expira en 1 hora.',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[email],
                fail_silently=False,
            )
            
            return Response({
                'success': True,
                'message': 'Si el correo existe, recibirás un enlace para restablecer tu contraseña.'
            }, status=status.HTTP_200_OK)
            
        except User.DoesNotExist:
            # Por seguridad, devolvemos el mismo mensaje aunque el usuario no exista
            return Response({
                'success': True,
                'message': 'Si el correo existe, recibirás un enlace para restablecer tu contraseña.'
            }, status=status.HTTP_200_OK)
        
        except Exception as e:
            return Response({
                'success': False,
                'message': 'No se pudo enviar el correo. Intenta más tarde.'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ResetPasswordAPIView(APIView):
    """
    Verifica el token y cambia la contraseña del usuario
    """
    permission_classes = []

    def post(self, request, uid, token):
        new_password = request.data.get('new_password')
        
        if not new_password:
            return Response({
                'success': False,
                'message': 'La nueva contraseña es requerida.'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            # Decodificar el uid
            user_id = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=user_id)
            
            # Verificar el token
            if default_token_generator.check_token(user, token):
                # Cambiar la contraseña
                user.set_password(new_password)
                user.save()
                
                return Response({
                    'success': True,
                    'message': 'Contraseña restablecida correctamente.'
                }, status=status.HTTP_200_OK)
            else:
                return Response({
                    'success': False,
                    'message': 'Enlace inválido o expirado.'
                }, status=status.HTTP_400_BAD_REQUEST)
                
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            return Response({
                'success': False,
                'message': 'Enlace inválido o expirado.'
            }, status=status.HTTP_400_BAD_REQUEST)