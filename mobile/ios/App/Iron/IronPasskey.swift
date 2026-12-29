import AuthenticationServices
import Capacitor
import CryptoKit

/// Face ID passkeys for trainiron.com, the same ones the website uses.
/// Needs the Associated Domains entitlement and trainiron.com/.well-known/apple-app-site-association.
final class IronPasskey: NSObject, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    typealias Done = (Result<JSObject, Error>) -> Void
    private let window: UIWindow?
    private let done: Done
    private var controller: ASAuthorizationController?

    init(window: UIWindow?, done: @escaping Done) {
        self.window = window
        self.done = done
    }

    func create(rp: String, challenge: Data, user: Data, name: String, salt: Data?) {
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: rp)
        let request = provider.createCredentialRegistrationRequest(challenge: challenge, name: name, userID: user)
        request.userVerificationPreference = .required
        if #available(iOS 18.0, *), let salt { request.prf = .inputValues(.saltInput1(salt)) }
        run(request)
    }

    func get(rp: String, challenge: Data, salt: Data?) {
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: rp)
        let request = provider.createCredentialAssertionRequest(challenge: challenge)
        request.userVerificationPreference = .required
        if #available(iOS 18.0, *), let salt { request.prf = .inputValues(.saltInput1(salt)) }
        run(request)
    }

    private func run(_ request: ASAuthorizationRequest) {
        let controller = ASAuthorizationController(authorizationRequests: [request])
        controller.delegate = self
        controller.presentationContextProvider = self
        self.controller = controller
        controller.performRequests()
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        window ?? ASPresentationAnchor()
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        done(.failure(error))
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        var answer = JSObject()
        if let made = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialRegistration {
            answer["credential"] = credential(made.credentialID, [
                "clientDataJSON": made.rawClientDataJSON.base64url,
                "attestationObject": (made.rawAttestationObject ?? Data()).base64url,
                "transports": ["internal", "hybrid"]
            ])
            if #available(iOS 18.0, *), let prf = made.prf {
                answer["prfOn"] = prf.isSupported
                if let first = prf.first { answer["prf"] = text(first) }
            }
        } else if let used = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialAssertion {
            answer["credential"] = credential(used.credentialID, [
                "clientDataJSON": used.rawClientDataJSON.base64url,
                "authenticatorData": used.rawAuthenticatorData.base64url,
                "signature": used.signature.base64url,
                "userHandle": used.userID.base64url
            ])
            if #available(iOS 18.0, *), let prf = used.prf { answer["prf"] = text(prf.first) }
        } else {
            done(.failure(ASAuthorizationError(.unknown)))
            return
        }
        done(.success(answer))
    }

    /// The same shape a browser gives, so the server checks both the same way.
    private func credential(_ id: Data, _ response: JSObject) -> JSObject {
        ["id": id.base64url, "rawId": id.base64url, "type": "public-key", "authenticatorAttachment": "platform",
         "clientExtensionResults": JSObject(), "response": response]
    }

    private func text(_ key: SymmetricKey) -> String {
        key.withUnsafeBytes { Data($0) }.base64EncodedString()
    }
}
