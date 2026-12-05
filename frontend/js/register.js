const API_URL =
    "http://127.0.0.1:8000";




const registerForm =
    document.getElementById(
        "registerForm"
    );


const messageDiv =
    document.getElementById(
        "message"
    );




function isValidPassword(
    password
) {

    const hasMinLength =
        password.length >= 8;


    const hasUppercase =
        /[A-Z]/.test(
            password
        );


    const hasNumber =
        /[0-9]/.test(
            password
        );


    return (
        hasMinLength &&
        hasUppercase &&
        hasNumber
    );
}




function isValidEmail(
    email
) {

    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        email
    );
}




function getErrorMessage(
    data,
    fallback
) {

    if (!data) {
        return fallback;
    }


    return (
        data.message ||
        data.detail ||
        fallback
    );
}




if (registerForm) {

    registerForm.addEventListener(
        "submit",
        async function(event) {

            event.preventDefault();


            const emailInput =
                document.getElementById(
                    "email"
                );


            const passwordInput =
                document.getElementById(
                    "password"
                );


            const confirmPasswordInput =
                document.getElementById(
                    "confirmPassword"
                );


            const email =
                emailInput.value
                    .trim()
                    .toLowerCase();


            const password =
                passwordInput.value;


            const confirmPassword =
                confirmPasswordInput.value;


          

            if (!email) {

                messageDiv.innerHTML = `
                    <div class="alert alert-danger">
                        Please enter your account email.
                    </div>
                `;

                return;
            }


            if (
                !isValidEmail(
                    email
                )
            ) {

                messageDiv.innerHTML = `
                    <div class="alert alert-danger">
                        Please enter a valid email address.
                    </div>
                `;

                return;
            }


            

            if (
                !isValidPassword(
                    password
                )
            ) {

                messageDiv.innerHTML = `
                    <div class="alert alert-danger">
                        Password must contain at least 8 characters,
                        one uppercase letter and one number.
                    </div>
                `;

                return;
            }


           

            if (
                password !==
                confirmPassword
            ) {

                messageDiv.innerHTML = `
                    <div class="alert alert-danger">
                        Passwords do not match.
                    </div>
                `;

                return;
            }


            try {

               

                const response =
                    await fetch(
                        `${API_URL}/register`,
                        {
                            method:
                                "POST",

                            headers: {
                                "Content-Type":
                                    "application/json"
                            },

                            body:
                                JSON.stringify({
                                    email:
                                        email,

                                    password:
                                        password
                                })
                        }
                    );


                const data =
                    await response.json();


                if (
                    !response.ok
                ) {

                    messageDiv.innerHTML = `
                        <div class="alert alert-danger">
                            ${getErrorMessage(
                                data,
                                "Could not activate account."
                            )}
                        </div>
                    `;

                    return;
                }


                if (
                    data.status ===
                    "success"
                ) {

                    let teamText =
                        "";


                    if (
                        data.user &&
                        data.user.team_name
                    ) {

                        teamText = `
                            <div class="mt-1">
                                Team:
                                <strong>
                                    ${data.user.team_name}
                                </strong>
                            </div>
                        `;
                    }


                    messageDiv.innerHTML = `
                        <div class="alert alert-success">
                            <div>
                                Account activated successfully.
                            </div>

                            ${teamText}

                            <div class="mt-1">
                                Redirecting to login...
                            </div>
                        </div>
                    `;


                    registerForm.reset();


                    setTimeout(
                        () => {

                            window.location.href =
                                "login.html";

                        },
                        1500
                    );


                } else {

                    messageDiv.innerHTML = `
                        <div class="alert alert-danger">
                            ${getErrorMessage(
                                data,
                                "Could not activate account."
                            )}
                        </div>
                    `;
                }


            } catch (error) {

                console.error(
                    "REGISTER ERROR:",
                    error
                );


                messageDiv.innerHTML = `
                    <div class="alert alert-danger">
                        Server connection error.
                    </div>
                `;
            }
        }
    );
}